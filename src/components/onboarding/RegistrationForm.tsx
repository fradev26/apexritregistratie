import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Building2 } from "lucide-react";

const registrationSchema = z.object({
  company_name: z.string().min(2, "Bedrijfsnaam moet minimaal 2 karakters bevatten"),
  kbo_number: z.string()
    .regex(/^\d{10}$/, "KBO-nummer moet exact 10 cijfers bevatten")
    .or(z.string().regex(/^\d{4}\.\d{3}\.\d{3}$/, "Ongeldig KBO-formaat")),
  btw_number: z.string()
    .regex(/^BE\d{10}$/, "BTW-nummer moet het formaat BE + 10 cijfers hebben")
    .optional()
    .or(z.literal("")),
  contact_name: z.string().min(2, "Contactpersoon moet minimaal 2 karakters bevatten"),
  contact_email: z.string().email("Ongeldig e-mailadres"),
  contact_phone: z.string()
    .min(9, "Telefoonnummer moet minimaal 9 cijfers bevatten")
    .optional()
    .or(z.literal("")),
  acceptTerms: z.boolean().refine(val => val === true, {
    message: "U moet akkoord gaan met de voorwaarden"
  }),
});

type RegistrationFormValues = z.infer<typeof registrationSchema>;

interface RegistrationFormProps {
  formRef: React.RefObject<HTMLDivElement>;
}

const RegistrationForm = ({ formRef }: RegistrationFormProps) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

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
    try {
      // Clean KBO number (remove dots if present)
      const cleanKbo = data.kbo_number.replace(/\./g, "");
      
      const { error } = await supabase
        .from("company_registrations")
        .insert({
          company_name: data.company_name,
          kbo_number: cleanKbo,
          btw_number: data.btw_number || null,
          contact_name: data.contact_name,
          contact_email: data.contact_email,
          contact_phone: data.contact_phone || null,
        });

      if (error) {
        console.error("Registration error:", error);
        toast.error("Er is iets misgegaan. Probeer het later opnieuw.");
        return;
      }

      // Send welcome email
      try {
        const emailResponse = await supabase.functions.invoke("send-welcome-email", {
          body: {
            companyName: data.company_name,
            contactName: data.contact_name,
            email: data.contact_email,
          },
        });

        if (emailResponse.error) {
          console.error("Welcome email error:", emailResponse.error);
          // Don't block registration if email fails
        }
      } catch (emailError) {
        console.error("Failed to send welcome email:", emailError);
        // Don't block registration if email fails
      }

      // Send admin notification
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
      } catch (notificationError) {
        console.error("Failed to send admin notification:", notificationError);
        // Non-blocking: registration succeeds even if notification fails
      }

      setIsSubmitted(true);
      toast.success("Registratie succesvol verzonden!");
    } catch (error) {
      console.error("Unexpected error:", error);
      toast.error("Er is iets misgegaan. Probeer het later opnieuw.");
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
                Bedankt voor uw registratie!
              </h3>
              <p className="text-muted-foreground text-lg leading-relaxed">
                Wij hebben uw aanvraag ontvangen en nemen binnen 2 werkdagen 
                contact met u op via het opgegeven e-mailadres.
              </p>
              <p className="text-sm text-muted-foreground">
                Heeft u vragen? Neem gerust contact met ons op.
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
            <CardTitle className="text-2xl">Start vandaag nog</CardTitle>
            <CardDescription className="text-base">
              Wij nemen binnen 2 werkdagen contact met u op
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
                      <FormLabel>Bedrijfsnaam *</FormLabel>
                      <FormControl>
                        <Input placeholder="Uw Taxi BV" {...field} />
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
                        <FormLabel>KBO-nummer *</FormLabel>
                        <FormControl>
                          <Input placeholder="0123456789" {...field} />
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
                        <FormLabel>BTW-nummer</FormLabel>
                        <FormControl>
                          <Input placeholder="BE0123456789" {...field} />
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
                      <FormLabel>Contactpersoon *</FormLabel>
                      <FormControl>
                        <Input placeholder="Jan Janssen" {...field} />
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
                        <FormLabel>E-mailadres *</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="info@uwtaxi.be" {...field} />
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
                        <FormLabel>Telefoonnummer</FormLabel>
                        <FormControl>
                          <Input type="tel" placeholder="+32 123 45 67 89" {...field} />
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
                          Ik ga akkoord met de{" "}
                          <Link 
                            to="/algemene-voorwaarden" 
                            target="_blank" 
                            className="text-primary underline hover:no-underline"
                          >
                            Algemene Voorwaarden
                          </Link>{" "}
                          en het{" "}
                          <Link 
                            to="/privacybeleid" 
                            target="_blank" 
                            className="text-primary underline hover:no-underline"
                          >
                            Privacybeleid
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
                      Bezig met verzenden...
                    </>
                  ) : (
                    "Mijn bedrijf registreren"
                  )}
                </Button>

                <p className="text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                  <span className="inline-block w-4 h-4">🔒</span>
                  Uw gegevens zijn veilig en worden niet gedeeld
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
