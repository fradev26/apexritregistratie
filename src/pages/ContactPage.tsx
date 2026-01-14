import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { ArrowLeft, Send, Mail, Phone, MapPin, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import apexLogo from "@/assets/apex-logo.png";

const contactSchema = z.object({
  name: z.string().min(2, "Naam moet minimaal 2 karakters bevatten").max(100),
  email: z.string().email("Ongeldig e-mailadres").max(255),
  company: z.string().max(100).optional().or(z.literal("")),
  phone: z.string().max(20).optional().or(z.literal("")),
  subject: z.string().min(1, "Selecteer een onderwerp"),
  message: z.string().min(10, "Bericht moet minimaal 10 karakters bevatten").max(2000),
});

type ContactFormValues = z.infer<typeof contactSchema>;

const ContactPage = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      email: "",
      company: "",
      phone: "",
      subject: "",
      message: "",
    },
  });

  const onSubmit = async (data: ContactFormValues) => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase.functions.invoke("send-contact-email", {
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
        toast.error("Er is iets misgegaan. Probeer het later opnieuw.");
        return;
      }

      setIsSubmitted(true);
      toast.success("Uw bericht is verzonden!");
    } catch (error) {
      console.error("Unexpected error:", error);
      toast.error("Er is iets misgegaan. Probeer het later opnieuw.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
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
              Terug
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-6 py-12">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Neem contact met ons op
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Heeft u vragen over APEX Tracker of onze diensten? Wij helpen u graag verder.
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
                    <h3 className="font-semibold text-foreground mb-1">E-mail</h3>
                    <p className="text-sm text-muted-foreground">support@apextracker.be</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Phone className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Telefoon</h3>
                    <p className="text-sm text-muted-foreground">+32 (0)2 123 45 67</p>
                    <p className="text-xs text-muted-foreground mt-1">Ma-Vr: 9:00 - 17:00</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Adres</h3>
                    <p className="text-sm text-muted-foreground">
                      Brussel, België
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div className="p-4 bg-muted/30 rounded-lg">
                <p className="text-sm text-muted-foreground">
                  <strong className="text-foreground">Reactietijd:</strong> Wij streven ernaar om binnen 1-2 werkdagen te reageren op uw bericht.
                </p>
              </div>
            </div>

            {/* Contact Form */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Stuur ons een bericht</CardTitle>
                  <CardDescription>
                    Vul het formulier in en wij nemen zo snel mogelijk contact met u op.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isSubmitted ? (
                    <div className="text-center py-8 space-y-4">
                      <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                        <CheckCircle2 className="w-8 h-8 text-primary" />
                      </div>
                      <h3 className="text-xl font-semibold text-foreground">
                        Bedankt voor uw bericht!
                      </h3>
                      <p className="text-muted-foreground max-w-md mx-auto">
                        Wij hebben uw bericht ontvangen en zullen zo snel mogelijk contact met u opnemen.
                        U ontvangt een bevestiging per e-mail.
                      </p>
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setIsSubmitted(false);
                          form.reset();
                        }}
                      >
                        Nieuw bericht versturen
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
                                <FormLabel>Naam *</FormLabel>
                                <FormControl>
                                  <Input placeholder="Uw naam" {...field} />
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
                                <FormLabel>E-mailadres *</FormLabel>
                                <FormControl>
                                  <Input type="email" placeholder="uw@email.be" {...field} />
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
                                <FormLabel>Bedrijfsnaam</FormLabel>
                                <FormControl>
                                  <Input placeholder="Uw bedrijf (optioneel)" {...field} />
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
                          name="subject"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Onderwerp *</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Selecteer een onderwerp" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="Algemene vraag">Algemene vraag</SelectItem>
                                  <SelectItem value="Prijs informatie">Prijs informatie</SelectItem>
                                  <SelectItem value="Technische ondersteuning">Technische ondersteuning</SelectItem>
                                  <SelectItem value="Demo aanvragen">Demo aanvragen</SelectItem>
                                  <SelectItem value="Facturatie">Facturatie</SelectItem>
                                  <SelectItem value="Anders">Anders</SelectItem>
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
                              <FormLabel>Bericht *</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Beschrijf uw vraag of opmerking..."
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
                              Bezig met verzenden...
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4 mr-2" />
                              Verstuur bericht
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
          <p>© {new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.</p>
          <div className="flex justify-center gap-4 mt-4">
            <Link to="/algemene-voorwaarden" className="hover:text-primary transition-colors">
              Algemene Voorwaarden
            </Link>
            <Link to="/privacybeleid" className="hover:text-primary transition-colors">
              Privacybeleid
            </Link>
            <Link to="/cookiebeleid" className="hover:text-primary transition-colors">
              Cookiebeleid
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ContactPage;
