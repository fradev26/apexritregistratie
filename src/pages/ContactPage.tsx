import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { trackPublicContactSubmitted } from '@/lib/analytics/conversions';
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Send, Mail, MapPin, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, ContactPageSchema } from "@/components/seo/JsonLd";

type ContactFormValues = {
  name: string;
  email: string;
  company: string;
  phone: string;
  subject: string;
  message: string;
};

const ContactPage = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Create schema with translations
  const contactSchema = z.object({
    name: z.string().min(2, t('contact.validation.nameMin')).max(100),
    email: z.string().email(t('contact.validation.emailInvalid')).max(255),
    company: z.string().max(100).optional().or(z.literal("")),
    phone: z.string().max(20).optional().or(z.literal("")),
    subject: z.string().min(1, t('contact.validation.subjectRequired')),
    message: z.string().min(10, t('contact.validation.messageMin')).max(2000),
  });

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      email: "",
      company: "",
      phone: "",
      subject: searchParams.get('onderwerp') === 'opstartbegeleiding' ? t('contact.subjects.startup') : "",
      message: "",
    },
  });

  useEffect(() => {
    if (searchParams.get('onderwerp') === 'opstartbegeleiding') {
      form.setValue('subject', t('contact.subjects.startup'));
    }
  }, [searchParams, t, form]);

  const onSubmit = async (data: ContactFormValues) => {
    setIsSubmitting(true);
    try {
      const { data: result, error } = await supabase.functions.invoke("send-contact-email", {
        body: {
          name: data.name,
          email: data.email,
          company: data.company || undefined,
          phone: data.phone || undefined,
          subject: data.subject,
          message: data.message,
        },
      });

      if (error) {
        console.error("Contact form error:", error);
        toast.error(t('errors.generic'));
        return;
      }

      if ((result as { success?: boolean } | null)?.success !== true) { toast.error(t('errors.generic')); return; }
      trackPublicContactSubmitted(result as { success?: boolean }, null, data.subject === t('contact.subjects.demo'));
      setIsSubmitted(true);
      toast.success(t('common.success'));
    } catch (error) {
      console.error("Unexpected error:", error);
      toast.error(t('errors.generic'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const subjects = [
    { value: t('contact.subjects.general'), label: t('contact.subjects.general') },
    { value: t('contact.subjects.pricing'), label: t('contact.subjects.pricing') },
    { value: t('contact.subjects.technical'), label: t('contact.subjects.technical') },
    { value: t('contact.subjects.demo'), label: t('contact.subjects.demo') },
    { value: t('contact.subjects.billing'), label: t('contact.subjects.billing') },
    { value: t('contact.subjects.startup'), label: t('contact.subjects.startup') },
    { value: t('contact.subjects.other'), label: t('contact.subjects.other') },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Contact | APEX Tracker - Neem Contact Op"
        description="Neem contact op met APEX Tracker. Vragen over ritregistratie, Chiron-compliance of prijzen? Wij helpen u graag. Reactie binnen 24 uur."
        canonical="/contact"
        type="website"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'Contact', url: 'https://apextracker.be/contact' },
        ]}
      />
      <ContactPageSchema
        url="https://apextracker.be/contact"
        email="info@apextracker.be"
        address={{
          streetAddress: "",
          addressLocality: "Gent",
          postalCode: "",
          addressCountry: "BE",
        }}
      />

      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={apexLogo} alt="APEX Tracker" className="h-8 w-8" />
            <span className="text-xl font-bold text-primary">APEX Tracker</span>
          </Link>
          <Button variant="ghost" asChild>
            <Link to="/" className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              {t('common.back')}
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-6 py-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              {t('contact.title')}
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {t('contact.subtitle')}
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Contact Info Cards */}
            <div className="lg:col-span-1 space-y-4">
              <Card>
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">{t('contact.info.email')}</h3>
                    <a
                      href="mailto:info@apextracker.be"
                      className="text-sm text-muted-foreground hover:text-primary transition-colors"
                    >
                      info@apextracker.be
                    </a>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">{t('contact.info.address')}</h3>
                    <p className="text-sm text-muted-foreground">
                      {t('companyInfo.name')}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t('companyInfo.address')}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">{t('contact.info.responseTitle', 'Reactietijd')}</h3>
                    <p className="text-sm text-muted-foreground">{t('contact.responseTime')}</p>
                  </div>
                </CardContent>
              </Card>

            </div>

            {/* Contact Form */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>{t('contact.sendMessage')}</CardTitle>
                  <CardDescription>
                    {t('contact.formSubtitle')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isSubmitted ? (
                    <div className="text-center py-8 space-y-4">
                      <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                        <CheckCircle2 className="w-8 h-8 text-primary" />
                      </div>
                      <h3 className="text-xl font-semibold text-foreground">
                        {t('contact.success.title')}
                      </h3>
                      <p className="text-muted-foreground max-w-md mx-auto">
                        {t('contact.success.message')}
                      </p>
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setIsSubmitted(false);
                          form.reset();
                        }}
                      >
                        {t('contact.success.newMessage')}
                      </Button>
                    </div>
                  ) : (
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                        <div className="grid sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t('contact.labels.name')} *</FormLabel>
                                <FormControl>
                                  <Input placeholder={t('contact.placeholders.name')} {...field} />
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
                                <FormLabel>{t('contact.labels.email')} *</FormLabel>
                                <FormControl>
                                  <Input type="email" placeholder={t('contact.placeholders.email')} {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="grid sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="company"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{t('contact.labels.company')}</FormLabel>
                                <FormControl>
                                  <Input placeholder={t('contact.placeholders.company')} {...field} />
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
                                <FormLabel>{t('contact.labels.phone')}</FormLabel>
                                <FormControl>
                                  <Input type="tel" placeholder={t('contact.placeholders.phone')} {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <FormField
                          control={form.control}
                          name="subject"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('contact.labels.subject')} *</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder={t('contact.placeholders.subject')} />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {subjects.map((subject) => (
                                    <SelectItem key={subject.value} value={subject.value}>
                                      {subject.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="message"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('contact.labels.message')} *</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder={t('contact.placeholders.message')}
                                  className="min-h-[150px] resize-none"
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <Button 
                          type="submit" 
                          className="w-full sm:w-auto"
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              {t('contact.submitting')}
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4 mr-2" />
                              {t('contact.submit')}
                            </>
                          )}
                        </Button>
                      </form>
                    </Form>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/50 px-6 py-8 mt-12">
        <div className="max-w-6xl mx-auto text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} APEX Tracker. {t('footer.copyright')}</p>
          <div className="flex justify-center gap-4 mt-4">
            <Link to="/algemene-voorwaarden" className="hover:text-primary transition-colors">
              {t('footer.terms')}
            </Link>
            <Link to="/privacybeleid" className="hover:text-primary transition-colors">
              {t('footer.privacy')}
            </Link>
            <Link to="/cookiebeleid" className="hover:text-primary transition-colors">
              {t('footer.cookies')}
            </Link>
          </div>
        </div>
        <div className="flex justify-center mt-4"><CookieSettingsButton /></div>
      </footer>
    </div>
  );
};

export default ContactPage;
