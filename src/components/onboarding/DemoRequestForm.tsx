import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Calendar, ArrowRight } from "lucide-react";

type DemoFormValues = {
  name: string;
  email: string;
  phone: string;
  fleet_size: string;
};

interface DemoRequestFormProps {
  onSwitchToFullForm: () => void;
}

const DemoRequestForm = ({ onSwitchToFullForm }: DemoRequestFormProps) => {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const demoSchema = z.object({
    name: z.string().min(2, t('demoRequest.validation.nameMin')),
    email: z.string().email(t('demoRequest.validation.emailInvalid')),
    phone: z.string().optional().or(z.literal("")),
    fleet_size: z.string().min(1, t('demoRequest.validation.fleetSizeRequired')),
  });

  const form = useForm<DemoFormValues>({
    resolver: zodResolver(demoSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      fleet_size: "",
    },
  });

  const onSubmit = async (data: DemoFormValues) => {
    setIsSubmitting(true);

    try {
      // Send demo request email
      const { error } = await supabase.functions.invoke('send-contact-email', {
        body: {
          name: data.name,
          email: data.email,
          phone: data.phone || 'Niet opgegeven',
          subject: 'demo',
          message: `Demo aanvraag - Vlootgrootte: ${data.fleet_size} voertuigen`,
        },
      });

      if (error) {
        console.error('Demo request error:', error);
        toast.error(t('errors.generic'));
        setIsSubmitting(false);
        return;
      }

      setIsSubmitted(true);
      toast.success(t('demoRequest.success.toast'));
    } catch (error) {
      console.error('Demo request error:', error);
      toast.error(t('errors.generic'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <Card className="bg-card border-primary/20">
        <CardContent className="p-8 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-xl font-bold text-foreground">
            {t('demoRequest.success.title')}
          </h3>
          <p className="text-muted-foreground leading-relaxed">
            {t('demoRequest.success.description')}
          </p>
          <Button variant="outline" onClick={onSwitchToFullForm} className="gap-2">
            {t('demoRequest.success.registerNow')}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border/50">
      <CardHeader className="text-center pb-2">
        <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-primary/10 flex items-center justify-center">
          <Calendar className="w-7 h-7 text-primary" />
        </div>
        <CardTitle className="text-xl">{t('demoRequest.title')}</CardTitle>
        <CardDescription className="text-base">
          {t('demoRequest.subtitle')}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('demoRequest.labels.name')} *</FormLabel>
                  <FormControl>
                    <Input placeholder={t('demoRequest.placeholders.name')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('demoRequest.labels.email')} *</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder={t('demoRequest.placeholders.email')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('demoRequest.labels.phone')}</FormLabel>
                  <FormControl>
                    <Input type="tel" placeholder={t('demoRequest.placeholders.phone')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fleet_size"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('demoRequest.labels.fleetSize')} *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('demoRequest.placeholders.fleetSize')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-popover border border-border">
                      <SelectItem value="1-3">{t('demoRequest.fleetSizes.small')}</SelectItem>
                      <SelectItem value="4-10">{t('demoRequest.fleetSizes.medium')}</SelectItem>
                      <SelectItem value="11+">{t('demoRequest.fleetSizes.large')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button 
              type="submit" 
              className="w-full py-5 mt-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t('demoRequest.submitting')}
                </>
              ) : (
                t('demoRequest.submit')
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground pt-2">
              {t('demoRequest.afterNote')}
            </p>

            <div className="pt-4 border-t border-border/50 text-center">
              <button
                type="button"
                onClick={onSwitchToFullForm}
                className="text-sm text-primary hover:underline"
              >
                {t('demoRequest.skipToRegistration')}
              </button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

export default DemoRequestForm;
