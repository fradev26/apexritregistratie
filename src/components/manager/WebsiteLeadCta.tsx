/**
 * WebsiteLeadCta — commerciële lead-sectie onder de embed snippet.
 *
 * Bedrijven zonder website kunnen er één aanvragen. Submit gaat via de
 * `submit-website-lead` edge function (publiek, met honeypot + rate limit).
 */
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Globe, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

const schema = z.object({
  company_name: z.string().trim().min(1, "Verplicht").max(150),
  contact_name: z.string().trim().min(1, "Verplicht").max(120),
  email: z.string().trim().email("Ongeldig e-mailadres").max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
  website: z.string().optional(), // honeypot
});

type FormValues = z.infer<typeof schema>;

interface Props {
  companyId: string;
}

export function WebsiteLeadCta({ companyId }: Props) {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { company_name: "", contact_name: "", email: "", phone: "", message: "", website: "" },
  });

  // Pre-fill from current company
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("companies")
        .select("name, contact_email")
        .eq("id", companyId)
        .maybeSingle();
      if (data) {
        reset({
          company_name: data.name ?? "",
          contact_name: "",
          email: data.contact_email ?? "",
          phone: "",
          message: "",
          website: "",
        });
      }
    })();
  }, [companyId, reset]);

  const onSubmit = async (values: FormValues) => {
    try {
      const { data, error } = await supabase.functions.invoke("submit-website-lead", {
        body: { ...values, tenant_id: companyId },
      });
      if (error || (data as { error?: string } | null)?.error) {
        toast.error("Verzenden mislukt. Probeer het opnieuw.");
        return;
      }
      setSubmitted(true);
      toast.success("Bedankt! We nemen snel contact met je op.");
    } catch {
      toast.error("Netwerkfout. Probeer het opnieuw.");
    }
  };

  return (
    <Card className="border-primary/20 bg-primary/[0.02]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-primary" />
          Geen website? Wij bouwen er één voor jouw taxibedrijf
        </CardTitle>
        <CardDescription>
          Volledig geïntegreerd met je boekingssysteem en snel online — zodat klanten direct kunnen reserveren.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {submitted ? (
          <div className="flex items-start gap-3 rounded-md border border-border bg-background p-4">
            <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
            <div className="text-sm">
              <p className="font-medium">Bedankt! We nemen snel contact met je op.</p>
              <p className="text-muted-foreground">Je aanvraag is goed ontvangen.</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            {/* Honeypot (off-screen, niet zichtbaar voor mensen) */}
            <div aria-hidden="true" className="absolute left-[-10000px] top-auto w-px h-px overflow-hidden">
              <Label htmlFor="website-hp">Website</Label>
              <Input id="website-hp" tabIndex={-1} autoComplete="off" {...register("website")} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="wl-company">Bedrijfsnaam *</Label>
                <Input id="wl-company" {...register("company_name")} aria-invalid={!!errors.company_name} />
                {errors.company_name && (
                  <p className="text-xs text-destructive">{errors.company_name.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wl-contact">Contactpersoon *</Label>
                <Input id="wl-contact" {...register("contact_name")} aria-invalid={!!errors.contact_name} />
                {errors.contact_name && (
                  <p className="text-xs text-destructive">{errors.contact_name.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wl-email">E-mail *</Label>
                <Input id="wl-email" type="email" {...register("email")} aria-invalid={!!errors.email} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wl-phone">Telefoon</Label>
                <Input id="wl-phone" type="tel" {...register("phone")} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wl-message">Opmerkingen</Label>
              <Textarea id="wl-message" rows={3} {...register("message")} />
            </div>

            <div className="pt-1">
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Versturen…
                  </>
                ) : (
                  "Website aanvragen"
                )}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
