import { btwFromKbo, formatPrice, isValidKbo, normalizeKbo, type SignupPlan } from '@/lib/signupPlan';
import { PRICING_TIERS, TIER_LIST, getYearlyMonthlyEquivalent } from '@/config/pricing';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { trackRegistrationCompleted } from '@/lib/analytics/conversions';
import { getAttributionForSignup } from '@/lib/analytics/attribution';
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { PasswordRequirements } from "@/components/ui/password-requirements";
import { isPasswordValid } from "@/lib/passwordValidation";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { readEdgeFunctionError, registrationErrorText } from "@/lib/edgeFunctionError";
import { CheckCircle2, Loader2, Building2, Mail } from "lucide-react";
import { WhatsAppLink } from "@/components/WhatsAppLink";

type RegistrationFormValues = {
  company_name: string;
  kbo_number: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  password: string;
  acceptTerms: boolean;
};

interface RegistrationFormProps {
  formRef: React.RefObject<HTMLDivElement>;
  selection?: SignupPlan;
  hasChosenPlan?: boolean;
  onSelectionChange?: (selection: SignupPlan) => void;
}

const RegistrationForm = ({ formRef, selection = { plan: 'starter', billing: 'monthly' }, hasChosenPlan = false, onSelectionChange }: RegistrationFormProps) => {
  const { t, i18n } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  // Shown under the form after a failed registration, with a way forward (log in / reset password).
  const [submitError, setSubmitError] = useState<{ text: string; code?: string } | null>(null);
  const navigate = useNavigate();

  const required = (field: string) => t('registration.validation.required', { field });
  const chosenTier = PRICING_TIERS[selection.plan];

  // Create schema with translations
  const registrationSchema = z.object({
    company_name: z.string().trim().min(1, required(t('registration.labels.companyName'))).min(2, t('registration.validation.companyNameMin')),
    kbo_number: z.string().transform(normalizeKbo).superRefine((value, ctx) => {
      if (!value) ctx.addIssue({ code: 'custom', message: required(t('registration.labels.kboNumber')) });
      else if (!/^\d{10}$/.test(value)) ctx.addIssue({ code: 'custom', message: t('registration.validation.kboFormat') });
      else if (!isValidKbo(value)) ctx.addIssue({ code: 'custom', message: t('registration.validation.kboChecksum') });
    }),
    contact_name: z.string().trim().min(1, required(t('registration.labels.contactName'))).min(2, t('registration.validation.contactNameMin')),
    contact_email: z.string().trim().superRefine((value, ctx) => {
      if (!value) ctx.addIssue({ code: 'custom', message: required(t('registration.labels.contactEmail')) });
      else if (!z.string().email().safeParse(value).success) ctx.addIssue({ code: 'custom', message: t('registration.validation.emailInvalid') });
    }),
    contact_phone: z.string()
      .min(9, t('registration.validation.phoneMin'))
      .optional()
      .or(z.literal("")),
    password: z.string().superRefine((value, ctx) => {
      if (!value) ctx.addIssue({ code: 'custom', message: required(t('common.password')) });
      else if (!isPasswordValid(value)) ctx.addIssue({ code: 'custom', message: t('registration.validation.passwordWeak') });
    }),
    acceptTerms: z.boolean().refine(val => val === true, {
      message: t('registration.validation.acceptTermsRequired')
    }),
  });

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      company_name: "",
      kbo_number: "",
      contact_name: "",
      contact_email: "",
      contact_phone: "",
      password: "",
      acceptTerms: false,
    },
  });

  const onSubmit = async (data: RegistrationFormValues) => {
    setIsSubmitting(true);
    setSubmitError(null);

    // Timeout na 30 seconden
    const timeoutId = setTimeout(() => {
      setIsSubmitting(false);
      toast.error(t('errors.generic'));
    }, 30000);

    try {
      // Clean KBO number (remove dots if present)
      const cleanKbo = normalizeKbo(data.kbo_number);
      // Belgian VAT number = BE + enterprise (KBO) number; derived so the customer types it once.
      const btwNumber = btwFromKbo(cleanKbo);
      
      const { data: result, error: createError } = await supabase.functions.invoke('create-manager-user', {
        body: {
          companyName: data.company_name,
          kboNumber: cleanKbo,
          btwNumber,
          contactName: data.contact_name,
          contactEmail: data.contact_email,
          contactPhone: data.contact_phone || null,
          password: data.password,
          attribution: getAttributionForSignup(),
          plan: selection.plan,
          billingCycle: selection.billing,
        },
      });

      if (createError) {
        const info = await readEdgeFunctionError(createError);
        const text = registrationErrorText(info, t);
        toast.error(text);
        setSubmitError({ text, code: info.code });
        clearTimeout(timeoutId);
        setIsSubmitting(false);
        return;
      }

      if (result?.success !== true) {
        toast.error(result?.error || t('errors.generic'));
        setSubmitError({ text: result?.error || t('errors.generic') });
        clearTimeout(timeoutId);
        setIsSubmitting(false);
        return;
      }


      // Send admin notification (non-blocking)
      try {
        await supabase.functions.invoke("send-registration-notification", {
          body: {
            companyName: data.company_name,
            kboNumber: cleanKbo,
            btwNumber,
            contactName: data.contact_name,
            contactEmail: data.contact_email,
            contactPhone: data.contact_phone || null,
          },
        });
      } catch (notificationError) {
        console.error("Failed to send admin notification:", notificationError);
      }

      clearTimeout(timeoutId);
      trackRegistrationCompleted(result, null);
      // Account is meteen actief: inloggen en naar de onboarding-wizard.
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: data.contact_email,
        password: data.password,
      });
      if (signInError) {
        setIsSubmitted(true);
        return;
      }
      toast.success(t('common.success'));
      navigate('/manager');
    } catch (error) {
      console.error("❌ Unexpected error during registration:", error);
      toast.error(t('errors.generic'));
      clearTimeout(timeoutId);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <Card className="bg-card border-primary/20">
        <CardContent className="p-8 md:p-12 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10 text-primary" />
          </div>
          <h3 className="text-2xl font-bold text-foreground">
            {t('registration.success.title')}
          </h3>
          <div className="flex items-center justify-center gap-3 text-muted-foreground">
            <Mail className="w-5 h-5" />
            <p className="text-lg">{t('registration.success.checkEmail')}</p>
          </div>
          <p className="text-muted-foreground leading-relaxed">
            {t('registration.success.emailSent')}
          </p>
          <p className="text-sm text-muted-foreground pt-4 border-t">
            {t('registration.success.noEmail')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border/50">
      <CardHeader className="text-center pb-2">
        <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-primary/10 flex items-center justify-center">
          <Building2 className="w-7 h-7 text-primary" />
        </div>
        <CardTitle className="text-2xl">{t('registration.title')}</CardTitle>
        <CardDescription className="text-base">
          {t('registration.subtitle')}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6 md:p-8">
        <div className="mb-6 pb-6 border-b border-border space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Select value={selection.plan} onValueChange={(plan) => onSelectionChange?.({ ...selection, plan: plan as SignupPlan['plan'] })}>
              <SelectTrigger aria-label={t('registration.planChoice')}><SelectValue /></SelectTrigger>
              <SelectContent>{TIER_LIST.map(tier => <SelectItem key={tier.key} value={tier.key}>{t(`pricing.plans.${tier.key}.name`)}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={selection.billing} onValueChange={(billing) => onSelectionChange?.({ ...selection, billing: billing as SignupPlan['billing'] })}>
              <SelectTrigger aria-label={t('manager.subscription.billingCycle')}><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="monthly">{t('pricing.monthly')}</SelectItem><SelectItem value="yearly">{t('pricing.yearly')}</SelectItem></SelectContent>
            </Select>
          </div>
          <h3 className="text-lg font-semibold">{t(`pricing.plans.${selection.plan}.name`)} · {t(`pricing.plans.${selection.plan}.vehicles`)} {t('pricing.vehicleLabel', { count: selection.plan === 'starter' ? 1 : 2 })}</h3>
          <p className="text-muted-foreground text-sm">€{formatPrice(selection.billing === 'yearly' ? getYearlyMonthlyEquivalent(chosenTier.monthly) : chosenTier.monthly, i18n.language)} {t('pricing.perVehicle')} · {t('manager.pricing.exclVat')} · {t(`pricing.${selection.billing}`)}</p>
          {selection.billing === 'yearly' && <p className="text-sm text-muted-foreground">{t('registration.annualPrice', { amount: formatPrice(chosenTier.monthly * 12 * 0.9, i18n.language) })}</p>}
          <p className="text-sm text-primary">{t('registration.trialSummary')}</p>
          <Button type="button" variant="link" className="p-0 h-auto" onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}>{t('registration.changePlan')}</Button>
        </div>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <FormField
              control={form.control}
              name="company_name"
              render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('registration.labels.companyName')} *</FormLabel>
                      <FormControl>
                        <Input placeholder={t('registration.placeholders.companyName')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="kbo_number"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('registration.labels.kboNumber')} *</FormLabel>
                        <FormControl>
                          <Input placeholder={t('registration.placeholders.kboNumber')} {...field} />
                        </FormControl>
                        <p className="text-xs text-muted-foreground" data-testid="btw-derived-note">{t('registration.btwDerived')}</p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                </div>

                <FormField
                  control={form.control}
                  name="contact_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('registration.labels.contactName')} *</FormLabel>
                      <FormControl>
                        <Input placeholder={t('registration.placeholders.contactName')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="contact_email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('registration.labels.contactEmail')} *</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder={t('registration.placeholders.contactEmail')} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="contact_phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('registration.labels.contactPhone')}</FormLabel>
                        <FormControl>
                          <Input type="tel" placeholder={t('registration.placeholders.contactPhone')} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('common.password')} *</FormLabel>
                      <FormControl>
                        <Input type="password" autoComplete="new-password" {...field} />
                      </FormControl>
                      <PasswordRequirements password={field.value} className="mt-2" />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="acceptTerms"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 mt-4">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="text-sm font-normal cursor-pointer">
                          {t('registration.labels.acceptTerms')}{" "}
                          <Link 
                            to="/algemene-voorwaarden" 
                            target="_blank" 
                            className="text-primary underline hover:no-underline"
                          >
                            {t('registration.labels.termsLink')}
                          </Link>{" "}
                          {t('registration.labels.and')}{" "}
                          <Link 
                            to="/privacybeleid" 
                            target="_blank" 
                            className="text-primary underline hover:no-underline"
                          >
                            {t('registration.labels.privacyLink')}
                          </Link>
                          {" "}*
                        </FormLabel>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />

                <Button 
                  type="submit" 
                  className="w-full text-lg py-6 mt-4"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      {t('registration.submitting')}
                    </>
                  ) : (
                    t('registration.submit')
                  )}
                </Button>

                {submitError && (
                  <div role="alert" data-testid="registration-error" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 space-y-3 text-sm">
                    <p className="text-destructive font-medium">{submitError.text}</p>
                    {submitError.code !== 'weak_password' && (
                      <>
                        <p className="text-muted-foreground">{t('registration.errorHelp.intro')}</p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Button asChild variant="outline" size="sm" className="flex-1">
                            <Link to="/manager">{t('registration.errorHelp.login')}</Link>
                          </Button>
                          <Button asChild variant="outline" size="sm" className="flex-1">
                            <Link to="/forgot-password?return=/manager">{t('registration.errorHelp.forgot')}</Link>
                          </Button>
                        </div>
                      </>
                    )}
                    <WhatsAppLink topic="question" className="inline-flex text-primary underline">
                      {t('registration.errorHelp.whatsapp')}
                    </WhatsAppLink>
                  </div>
                )}

                <p className="text-center text-sm text-muted-foreground" data-testid="next-step-note">{t('registration.nextStepNote')}</p>

                <p className="text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                  <span className="inline-block w-4 h-4">🔒</span>
                  {t('registration.securityNote')}
                </p>
              </form>
            </Form>
          </CardContent>
        </Card>
      );
    };
    
    export default RegistrationForm;
