import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Building2, Mail } from "lucide-react";

type RegistrationFormValues = {
  company_name: string;
  kbo_number: string;
  btw_number: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  acceptTerms: boolean;
};

interface RegistrationFormProps {
  formRef: React.RefObject<HTMLDivElement>;
}

const RegistrationForm = ({ formRef }: RegistrationFormProps) => {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Create schema with translations
  const registrationSchema = z.object({
    company_name: z.string().min(2, t('registration.validation.companyNameMin')),
    kbo_number: z.string()
      .regex(/^\d{10}$/, t('registration.validation.kboFormat'))
      .or(z.string().regex(/^\d{4}\.\d{3}\.\d{3}$/, t('registration.validation.kboFormatAlt'))),
    btw_number: z.string()
      .regex(/^BE\d{10}$/, t('registration.validation.btwFormat'))
      .optional()
      .or(z.literal("")),
    contact_name: z.string().min(2, t('registration.validation.contactNameMin')),
    contact_email: z.string().email(t('registration.validation.emailInvalid')),
    contact_phone: z.string()
      .min(9, t('registration.validation.phoneMin'))
      .optional()
      .or(z.literal("")),
    acceptTerms: z.boolean().refine(val => val === true, {
      message: t('registration.validation.acceptTermsRequired')
    }),
  });

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      company_name: "",
      kbo_number: "",
      btw_number: "",
      contact_name: "",
      contact_email: "",
      contact_phone: "",
      acceptTerms: false,
    },
  });

  const onSubmit = async (data: RegistrationFormValues) => {
    setIsSubmitting(true);
    console.log('🚀 Starting registration...', { 
      company: data.company_name, 
      kbo: data.kbo_number,
      email: data.contact_email 
    });

    // Timeout na 30 seconden
    const timeoutId = setTimeout(() => {
      console.error('⏱️ Registration timeout after 30 seconds');
      setIsSubmitting(false);
      toast.error(t('errors.generic'));
    }, 30000);

    try {
      // Clean KBO number (remove dots if present)
      const cleanKbo = data.kbo_number.replace(/\./g, "");
      
      // Single Edge Function call handles everything:
      // 1. Creates company (via SECURITY DEFINER function)
      // 2. Creates registration record
      // 3. Creates auth user
      // 4. Creates user_roles record
      console.log('🏢 Calling create-manager-user Edge Function...');
      const { data: result, error: createError } = await supabase.functions.invoke('create-manager-user', {
        body: {
          companyName: data.company_name,
          kboNumber: cleanKbo,
          btwNumber: data.btw_number || null,
          contactName: data.contact_name,
          contactEmail: data.contact_email,
          contactPhone: data.contact_phone || null,
        },
      });

      if (createError) {
        console.error('❌ Registration failed:', createError);
        const errorMessage = result?.error || createError.message || t('errors.generic');
        toast.error(errorMessage);
        clearTimeout(timeoutId);
        setIsSubmitting(false);
        return;
      }

      if (!result?.success) {
        console.error('❌ Registration failed:', result?.error);
        toast.error(result?.error || t('errors.generic'));
        clearTimeout(timeoutId);
        setIsSubmitting(false);
        return;
      }

      console.log('✅ Registration complete:', result);

      // Send credentials email with direct reset link
      console.log('📧 Sending credentials email...');
      const { error: credentialsEmailError } = await supabase.functions.invoke('send-manager-credentials-email', {
        body: {
          email: data.contact_email,
          contactName: data.contact_name,
          companyName: data.company_name,
          resetLink: result.resetLink, // Direct password reset link from Supabase Admin API
        },
      });

      if (credentialsEmailError) {
        console.warn('⚠️ Failed to send credentials email:', credentialsEmailError);
      } else {
        console.log('✅ Credentials email sent with direct reset link');
      }

      // Send admin notification (non-blocking)
      console.log('📨 Sending admin notification...');
      try {
        await supabase.functions.invoke("send-registration-notification", {
          body: {
            companyName: data.company_name,
            kboNumber: cleanKbo,
            btwNumber: data.btw_number || null,
            contactName: data.contact_name,
            contactEmail: data.contact_email,
            contactPhone: data.contact_phone || null,
          },
        });
        console.log('✅ Admin notification sent');
      } catch (notificationError) {
        console.warn("⚠️ Failed to send admin notification:", notificationError);
      }

      console.log('🎉 Registration complete!');
      clearTimeout(timeoutId);
      setIsSubmitted(true);
      toast.success(t('common.success'));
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
      <section ref={formRef} className="px-6 py-24">
        <div className="max-w-xl mx-auto">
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
        </div>
      </section>
    );
  }

  return (
    <section ref={formRef} className="px-6 py-24">
      <div className="max-w-xl mx-auto">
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
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="btw_number"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('registration.labels.btwNumber')}</FormLabel>
                        <FormControl>
                          <Input placeholder={t('registration.placeholders.btwNumber')} {...field} />
                        </FormControl>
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

                <p className="text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                  <span className="inline-block w-4 h-4">🔒</span>
                  {t('registration.securityNote')}
                </p>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default RegistrationForm;
