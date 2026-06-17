import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, CheckCircle2, AlertTriangle, Mail, RefreshCw, ArrowLeft, ArrowRight, Copy } from "lucide-react";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type UserMode = "existing" | "new";
type CompanyMode = "existing" | "new";
type SubKind = "manual" | "stripe";

interface ManagerHit {
  user_id: string;
  email: string;
  display_name: string | null;
  company_id: string | null;
  company_name: string | null;
  email_confirmed: boolean;
}

const ERR: Record<string, string> = {
  email_exists: "Email bestaat al — kies 'Bestaande user'.",
  stripe_active: "Bedrijf heeft al een actief Stripe-abonnement.",
  manual_active: "Bedrijf heeft al een actief handmatig abonnement.",
  plan_inactive: "Gekozen plan is niet meer actief.",
  forbidden: "Alleen platform admins.",
  user_not_found: "Gebruiker niet gevonden.",
  company_not_found: "Bedrijf niet gevonden.",
  invalid_input: "Ongeldige invoer — controleer alle velden.",
  rollback: "Onboarding mislukt — alle wijzigingen ongedaan gemaakt.",
};

const empty = {
  details: { name: "", kboNumber: "", btwNumber: "", contactEmail: "", contactPhone: "", exploitatievergunningNummer: "" },
  billing: { companyName: "", contactName: "", billingEmail: "", addressLine1: "", addressLine2: "", postalCode: "", city: "", country: "BE", vatNumber: "", peppolId: "" },
};

export function AdminFullOnboardingDialog({ open, onOpenChange }: Props) {
  const [step, setStep] = useState(1);

  // Step 1
  const [userMode, setUserMode] = useState<UserMode>("new");
  const [companyMode, setCompanyMode] = useState<CompanyMode>("new");
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<ManagerHit | null>(null);
  const [newUser, setNewUser] = useState({ email: "", name: "", phone: "" });
  const [emailCheck, setEmailCheck] = useState<{ checking: boolean; exists?: boolean }>({ checking: false });
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");

  // Step 2
  const [details, setDetails] = useState(empty.details);
  const [billing, setBilling] = useState(empty.billing);

  // Step 3
  const [subKind, setSubKind] = useState<SubKind>("manual");
  const [planId, setPlanId] = useState("");
  const [vehicleCount, setVehicleCount] = useState(1);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [reason, setReason] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(false);

  // Submit
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: true; user_id: string; company_id: string; subscription: { kind: string; checkout_url?: string }; checkout_url: string | null; email_sent: boolean; email_error: string | null } | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorStage, setErrorStage] = useState<string | null>(null);

  // Reset
  useEffect(() => {
    if (!open) {
      setTimeout(() => {
        setStep(1);
        setUserMode("new"); setCompanyMode("new");
        setSearch(""); setSelectedUser(null); setNewUser({ email: "", name: "", phone: "" });
        setSelectedCompanyId("");
        setDetails(empty.details); setBilling(empty.billing);
        setSubKind("manual"); setPlanId(""); setVehicleCount(1); setBillingCycle("monthly");
        setStartsAt(""); setEndsAt(""); setReason(""); setReplaceExisting(false);
        setSubmitting(false); setResult(null); setErrorCode(null); setErrorStage(null);
        setEmailCheck({ checking: false });
      }, 200);
    }
  }, [open]);

  // Data
  const { data: plans = [] } = useQuery({
    queryKey: ["pricing-plans-admin"],
    queryFn: async () => {
      const { data } = await supabase.from("pricing_plans").select("*").eq("is_active", true).order("min_vehicles");
      return data || [];
    },
    enabled: open,
  });

  const { data: companies = [] } = useQuery({
    queryKey: ["companies-mini"],
    queryFn: async () => {
      const { data } = await supabase.from("companies").select("id, name, kbo_number, btw_number, contact_email, contact_phone, exploitatievergunning_nummer, stripe_subscription_id, subscription_status, subscription_source, manual_status").order("name");
      return data || [];
    },
    enabled: open,
  });

  const { data: managerHits = [], isFetching: searching } = useQuery({
    queryKey: ["admin-search-managers", search],
    queryFn: async () => {
      const { data } = await supabase.rpc("admin_search_managers", { _query: search });
      return (data || []) as ManagerHit[];
    },
    enabled: open && userMode === "existing",
  });

  // Live email check
  useEffect(() => {
    if (userMode !== "new" || !newUser.email || !/^\S+@\S+\.\S+$/.test(newUser.email)) {
      setEmailCheck({ checking: false });
      return;
    }
    setEmailCheck({ checking: true });
    const t = setTimeout(async () => {
      const { data } = await supabase.functions.invoke("admin-check-email", { body: { email: newUser.email } });
      setEmailCheck({ checking: false, exists: !!data?.exists });
    }, 500);
    return () => clearTimeout(t);
  }, [newUser.email, userMode]);

  // Auto-link existing company when selecting user
  useEffect(() => {
    if (selectedUser?.company_id) {
      setCompanyMode("existing");
      setSelectedCompanyId(selectedUser.company_id);
    }
  }, [selectedUser]);

  // Pre-fill step 2 fields when existing company selected
  const existingCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId),
    [companies, selectedCompanyId]
  );

  useEffect(() => {
    if (companyMode === "existing" && existingCompany) {
      setDetails({
        name: existingCompany.name || "",
        kboNumber: existingCompany.kbo_number || "",
        btwNumber: existingCompany.btw_number || "",
        contactEmail: existingCompany.contact_email || "",
        contactPhone: existingCompany.contact_phone || "",
        exploitatievergunningNummer: existingCompany.exploitatievergunning_nummer || "",
      });
    }
  }, [companyMode, existingCompany]);

  // Pre-fill billing from new-user email & contact name
  useEffect(() => {
    const email = userMode === "existing" ? selectedUser?.email : newUser.email;
    const name = userMode === "existing" ? (selectedUser?.display_name || "") : newUser.name;
    if (email && !billing.billingEmail) setBilling((b) => ({ ...b, billingEmail: email, contactName: name || b.contactName }));
  }, [userMode, selectedUser, newUser.email, newUser.name, billing.billingEmail]);

  useEffect(() => {
    if (details.name && !billing.companyName) setBilling((b) => ({ ...b, companyName: details.name }));
  }, [details.name, billing.companyName]);

  // Validation
  const userValid = userMode === "existing"
    ? !!selectedUser
    : !!newUser.email && !!newUser.name && /^\S+@\S+\.\S+$/.test(newUser.email) && emailCheck.exists === false;

  const companySelectValid = companyMode === "existing" ? !!selectedCompanyId : true;

  const step1Valid = userValid && companySelectValid;

  const step2Valid = !!details.name && !!details.kboNumber && !!details.contactEmail
    && !!billing.companyName && !!billing.contactName && !!billing.billingEmail
    && !!billing.addressLine1 && !!billing.postalCode && !!billing.city;

  const step3Valid = subKind === "manual"
    ? !!planId && vehicleCount >= 1
    : vehicleCount >= 1;

  const canSubmit = step1Valid && step2Valid && step3Valid;

  async function submit() {
    setSubmitting(true);
    setErrorCode(null);
    setErrorStage(null);

    const body = {
      user: userMode === "existing"
        ? { mode: "existing", userId: selectedUser!.user_id }
        : { mode: "new", email: newUser.email, name: newUser.name, phone: newUser.phone || null },
      company: companyMode === "existing"
        ? { mode: "existing", companyId: selectedCompanyId }
        : { mode: "new" },
      details: {
        name: details.name,
        kboNumber: details.kboNumber,
        btwNumber: details.btwNumber || null,
        contactEmail: details.contactEmail,
        contactPhone: details.contactPhone || null,
        exploitatievergunningNummer: details.exploitatievergunningNummer || null,
      },
      billing: {
        companyName: billing.companyName,
        contactName: billing.contactName,
        billingEmail: billing.billingEmail,
        addressLine1: billing.addressLine1,
        addressLine2: billing.addressLine2 || null,
        postalCode: billing.postalCode,
        city: billing.city,
        country: billing.country || "BE",
        vatNumber: billing.vatNumber || null,
        peppolId: billing.peppolId || null,
      },
      subscription: subKind === "manual"
        ? {
            kind: "manual" as const,
            planId, vehicleCount,
            startsAt: startsAt || null, endsAt: endsAt || null,
            reason: reason || null, replaceExisting,
          }
        : { kind: "stripe" as const, vehicleCount, billingCycle },
    };

    const { data, error } = await supabase.functions.invoke("admin-full-onboarding", { body });
    setSubmitting(false);
    if (error || data?.error) {
      const code = (data?.error as string) || "internal";
      setErrorCode(code);
      if (data?.stage) setErrorStage(data.stage as string);
      return;
    }
    setResult(data);
  }

  const selectedPlan = plans.find((p: { id: string }) => p.id === planId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Klant volledig onboarden</DialogTitle>
          <DialogDescription>
            Stap {step} van 4 — {["Gebruiker & bedrijf", "Bedrijfsgegevens", "Abonnement", "Review & bevestigen"][step - 1]}
          </DialogDescription>
        </DialogHeader>

        {/* Progress */}
        {!result && (
          <div className="flex gap-1 mb-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className={`h-1 flex-1 rounded ${n <= step ? "bg-primary" : "bg-muted"}`} />
            ))}
          </div>
        )}

        {/* SUCCESS */}
        {result && (
          <div className="space-y-4">
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Klant volledig geonboarded</AlertTitle>
              <AlertDescription className="space-y-1">
                <div>Gebruiker, bedrijf, billing en abonnement aangemaakt.</div>
                <div>{result.email_sent ? "✓ Welkomstmail verstuurd" : "⚠ Mail niet verstuurd — gebruik onderstaande knop"}</div>
                {result.email_error && <div className="text-xs text-muted-foreground">{result.email_error}</div>}
              </AlertDescription>
            </Alert>

            {result.checkout_url && (
              <Alert>
                <AlertTitle>Stripe checkout link</AlertTitle>
                <AlertDescription className="space-y-2">
                  <p className="text-xs">Deel deze link met de klant indien de mail niet aankomt:</p>
                  <div className="flex gap-2 items-center">
                    <Input readOnly value={result.checkout_url} className="text-xs font-mono" />
                    <Button size="sm" variant="outline" onClick={() => {
                      navigator.clipboard.writeText(result.checkout_url!);
                      toast.success("Link gekopieerd");
                    }}>
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2">
              <Button onClick={() => onOpenChange(false)}>Sluiten</Button>
              {!result.email_sent && (
                <Button variant="outline" onClick={async () => {
                  const { error } = await supabase.functions.invoke("admin-resend-setup-email", {
                    body: { userId: result.user_id, companyId: result.company_id },
                  });
                  if (error) toast.error("Verzenden mislukt"); else toast.success("E-mail opnieuw verzonden");
                }}>
                  <Mail className="mr-2 h-4 w-4" /> Mail opnieuw versturen
                </Button>
              )}
            </div>
          </div>
        )}

        {/* STEP 1 — User & Company */}
        {!result && step === 1 && (
          <div className="space-y-6">
            <div>
              <Label className="mb-2 block">Gebruiker</Label>
              <Tabs value={userMode} onValueChange={(v) => setUserMode(v as UserMode)}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="new">Nieuwe user</TabsTrigger>
                  <TabsTrigger value="existing">Bestaande user</TabsTrigger>
                </TabsList>
                <TabsContent value="new" className="space-y-3 pt-3">
                  <div>
                    <Label>E-mail *</Label>
                    <Input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
                    {emailCheck.checking && <p className="text-xs text-muted-foreground mt-1"><Loader2 className="inline h-3 w-3 animate-spin mr-1" />Controleren...</p>}
                    {emailCheck.exists === true && <p className="text-xs text-destructive mt-1">⚠ Email bestaat al — gebruik 'Bestaande user'</p>}
                    {emailCheck.exists === false && newUser.email && <p className="text-xs text-green-600 mt-1">✓ Beschikbaar</p>}
                  </div>
                  <div>
                    <Label>Naam *</Label>
                    <Input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
                  </div>
                  <div>
                    <Label>Telefoon (optioneel)</Label>
                    <Input value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} />
                  </div>
                  <p className="text-xs text-muted-foreground">De gebruiker ontvangt automatisch een reset-mail om hun wachtwoord in te stellen.</p>
                </TabsContent>
                <TabsContent value="existing" className="space-y-3 pt-3">
                  <Input placeholder="Zoek op email, naam, bedrijf..." value={search} onChange={(e) => setSearch(e.target.value)} />
                  <div className="max-h-60 overflow-y-auto border rounded-md">
                    {searching && <div className="p-3 text-sm text-muted-foreground"><Loader2 className="inline mr-2 h-3 w-3 animate-spin" />Zoeken...</div>}
                    {!searching && managerHits.length === 0 && <div className="p-3 text-sm text-muted-foreground">Geen resultaten</div>}
                    {managerHits.map((h) => (
                      <button
                        type="button"
                        key={h.user_id}
                        onClick={() => setSelectedUser(h)}
                        className={`w-full text-left p-3 border-b last:border-b-0 hover:bg-muted transition ${selectedUser?.user_id === h.user_id ? "bg-muted" : ""}`}
                      >
                        <div className="font-medium text-sm">{h.email}</div>
                        <div className="text-xs text-muted-foreground flex gap-2 items-center">
                          {h.display_name && <span>{h.display_name}</span>}
                          {h.company_name && <span>· {h.company_name}</span>}
                          {!h.email_confirmed && <Badge variant="outline" className="text-xs">Niet geactiveerd</Badge>}
                        </div>
                      </button>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </div>

            <div>
              <Label className="mb-2 block">Bedrijf</Label>
              {selectedUser?.company_id ? (
                <Alert>
                  <AlertDescription>Bestaande company gebruikt: <strong>{selectedUser.company_name}</strong></AlertDescription>
                </Alert>
              ) : (
                <Tabs value={companyMode} onValueChange={(v) => setCompanyMode(v as CompanyMode)}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="new">Nieuw bedrijf</TabsTrigger>
                    <TabsTrigger value="existing">Bestaand bedrijf</TabsTrigger>
                  </TabsList>
                  <TabsContent value="new" className="pt-3">
                    <p className="text-xs text-muted-foreground">Bedrijfsgegevens worden in stap 2 ingevuld.</p>
                  </TabsContent>
                  <TabsContent value="existing" className="pt-3">
                    <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                      <SelectTrigger><SelectValue placeholder="Kies bedrijf..." /></SelectTrigger>
                      <SelectContent>
                        {companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TabsContent>
                </Tabs>
              )}
            </div>
          </div>
        )}

        {/* STEP 2 — Company details + billing */}
        {!result && step === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold mb-3">Bedrijfsgegevens</h3>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Bedrijfsnaam *</Label><Input value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} /></div>
                <div><Label>KBO nummer *</Label><Input value={details.kboNumber} onChange={(e) => setDetails({ ...details, kboNumber: e.target.value })} /></div>
                <div><Label>BTW (optioneel)</Label><Input value={details.btwNumber} onChange={(e) => setDetails({ ...details, btwNumber: e.target.value })} /></div>
                <div>
                  <Label>EV vergunningsnummer</Label>
                  <Input value={details.exploitatievergunningNummer} onChange={(e) => setDetails({ ...details, exploitatievergunningNummer: e.target.value })} placeholder="Optioneel — verplicht vóór ritten" />
                </div>
                <div><Label>Contact email *</Label><Input type="email" value={details.contactEmail} onChange={(e) => setDetails({ ...details, contactEmail: e.target.value })} /></div>
                <div><Label>Contact telefoon</Label><Input value={details.contactPhone} onChange={(e) => setDetails({ ...details, contactPhone: e.target.value })} /></div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold mb-3">Facturatie</h3>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Facturatie naam *</Label><Input value={billing.companyName} onChange={(e) => setBilling({ ...billing, companyName: e.target.value })} /></div>
                <div><Label>Contactpersoon *</Label><Input value={billing.contactName} onChange={(e) => setBilling({ ...billing, contactName: e.target.value })} /></div>
                <div className="col-span-2"><Label>Facturatie email *</Label><Input type="email" value={billing.billingEmail} onChange={(e) => setBilling({ ...billing, billingEmail: e.target.value })} /></div>
                <div className="col-span-2"><Label>Adres *</Label><Input value={billing.addressLine1} onChange={(e) => setBilling({ ...billing, addressLine1: e.target.value })} /></div>
                <div className="col-span-2"><Label>Adres regel 2</Label><Input value={billing.addressLine2} onChange={(e) => setBilling({ ...billing, addressLine2: e.target.value })} /></div>
                <div><Label>Postcode *</Label><Input value={billing.postalCode} onChange={(e) => setBilling({ ...billing, postalCode: e.target.value })} /></div>
                <div><Label>Stad *</Label><Input value={billing.city} onChange={(e) => setBilling({ ...billing, city: e.target.value })} /></div>
                <div><Label>Land</Label><Input value={billing.country} onChange={(e) => setBilling({ ...billing, country: e.target.value })} /></div>
                <div><Label>BTW (Stripe)</Label><Input value={billing.vatNumber} onChange={(e) => setBilling({ ...billing, vatNumber: e.target.value })} placeholder="BE0123456789" /></div>
                <div className="col-span-2"><Label>Peppol ID (optioneel)</Label><Input value={billing.peppolId} onChange={(e) => setBilling({ ...billing, peppolId: e.target.value })} /></div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 — Subscription */}
        {!result && step === 3 && (
          <div className="space-y-4">
            <RadioGroup value={subKind} onValueChange={(v) => setSubKind(v as SubKind)}>
              <div className="flex items-start gap-3 border rounded-md p-3 cursor-pointer" onClick={() => setSubKind("manual")}>
                <RadioGroupItem value="manual" id="sub-manual" className="mt-1" />
                <div>
                  <Label htmlFor="sub-manual" className="font-medium">Handmatig toekennen</Label>
                  <p className="text-xs text-muted-foreground">Admin grant — geen Stripe betaling vereist. Voor pilots, interne accounts, custom deals.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 border rounded-md p-3 cursor-pointer" onClick={() => setSubKind("stripe")}>
                <RadioGroupItem value="stripe" id="sub-stripe" className="mt-1" />
                <div>
                  <Label htmlFor="sub-stripe" className="font-medium">Stripe checkout link sturen</Label>
                  <p className="text-xs text-muted-foreground">Genereert een checkout sessie (eerste factuur na API-activatie) en stuurt link via welkomstmail.</p>
                </div>
              </div>
            </RadioGroup>

            <div className="space-y-3 pt-2">
              <div>
                <Label>Aantal voertuigen *</Label>
                <Input type="number" min={1} value={vehicleCount} onChange={(e) => setVehicleCount(Math.max(1, parseInt(e.target.value) || 1))} />
              </div>

              {subKind === "manual" && (
                <>
                  <div>
                    <Label>Plan *</Label>
                    <Select value={planId} onValueChange={setPlanId}>
                      <SelectTrigger><SelectValue placeholder="Kies een plan..." /></SelectTrigger>
                      <SelectContent>
                        {plans.map((p: { id: string; name: string; price_per_vehicle: number; min_vehicles: number; max_vehicles: number | null }) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} — €{p.price_per_vehicle}/voertuig ({p.min_vehicles}{p.max_vehicles ? `-${p.max_vehicles}` : "+"} voertuigen)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Startdatum</Label>
                      <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                      <p className="text-xs text-muted-foreground mt-1">Leeg = nu</p>
                    </div>
                    <div>
                      <Label>Einddatum</Label>
                      <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                      <p className="text-xs text-muted-foreground mt-1">Leeg = onbeperkt</p>
                    </div>
                  </div>
                  <div>
                    <Label>Reden (audit)</Label>
                    <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Bijv: Pilootklant Q2..." />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={replaceExisting} onCheckedChange={(v) => setReplaceExisting(!!v)} />
                    Bestaand handmatig abonnement vervangen (indien aanwezig)
                  </label>
                </>
              )}

              {subKind === "stripe" && (
                <div>
                  <Label>Billing cycle</Label>
                  <Select value={billingCycle} onValueChange={(v) => setBillingCycle(v as "monthly" | "yearly")}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Maandelijks</SelectItem>
                      <SelectItem value="yearly">Jaarlijks (-10%)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-2">Stripe bepaalt automatisch de juiste tier op basis van het aantal voertuigen. eerste factuur na API-activatie.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4 — Review */}
        {!result && step === 4 && (
          <div className="space-y-3 text-sm">
            <ReviewSection title="Gebruiker" onEdit={() => setStep(1)}>
              {userMode === "existing"
                ? <>{selectedUser?.email} <Badge variant="outline">bestaand</Badge></>
                : <>{newUser.email} ({newUser.name}) <Badge variant="outline">nieuw</Badge></>}
            </ReviewSection>
            <ReviewSection title="Bedrijf" onEdit={() => setStep(1)}>
              {companyMode === "existing"
                ? <>{existingCompany?.name} <Badge variant="outline">bestaand</Badge></>
                : <>{details.name} <Badge variant="outline">nieuw</Badge></>}
            </ReviewSection>
            <ReviewSection title="Bedrijfsgegevens" onEdit={() => setStep(2)}>
              <div className="text-xs space-y-0.5">
                <div>KBO: {details.kboNumber}</div>
                {details.btwNumber && <div>BTW: {details.btwNumber}</div>}
                <div>Contact: {details.contactEmail} {details.contactPhone && `· ${details.contactPhone}`}</div>
                <div>EV: {details.exploitatievergunningNummer || <span className="text-muted-foreground">(leeg — ritten geblokkeerd tot ingevuld)</span>}</div>
              </div>
            </ReviewSection>
            <ReviewSection title="Facturatie" onEdit={() => setStep(2)}>
              <div className="text-xs space-y-0.5">
                <div>{billing.companyName} · {billing.contactName}</div>
                <div>{billing.addressLine1}, {billing.postalCode} {billing.city}, {billing.country}</div>
                <div>{billing.billingEmail}</div>
              </div>
            </ReviewSection>
            <ReviewSection title="Abonnement" onEdit={() => setStep(3)}>
              {subKind === "manual" ? (
                <div className="text-xs">
                  Manual · {selectedPlan?.name} × {vehicleCount} voertuig(en)
                  {endsAt && ` · tot ${new Date(endsAt).toLocaleDateString("nl-BE")}`}
                </div>
              ) : (
                <div className="text-xs">Stripe checkout ({billingCycle}) × {vehicleCount} voertuig(en) — link in welkomstmail</div>
              )}
            </ReviewSection>

            {errorCode && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Mislukt {errorStage && `(stap: ${errorStage})`}</AlertTitle>
                <AlertDescription>{ERR[errorCode] || errorCode}</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {!result && (
          <DialogFooter className="gap-2">
            {step > 1 && <Button variant="outline" onClick={() => setStep(step - 1)} disabled={submitting}><ArrowLeft className="mr-1 h-4 w-4" />Terug</Button>}
            {step === 1 && <Button onClick={() => setStep(2)} disabled={!step1Valid}>Volgende<ArrowRight className="ml-1 h-4 w-4" /></Button>}
            {step === 2 && <Button onClick={() => setStep(3)} disabled={!step2Valid}>Volgende<ArrowRight className="ml-1 h-4 w-4" /></Button>}
            {step === 3 && <Button onClick={() => setStep(4)} disabled={!step3Valid}>Naar review<ArrowRight className="ml-1 h-4 w-4" /></Button>}
            {step === 4 && (
              <Button onClick={submit} disabled={!canSubmit || submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {errorCode ? <><RefreshCw className="mr-2 h-4 w-4" />Opnieuw proberen</> : "Onboarden"}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReviewSection({ title, children, onEdit }: { title: string; children: React.ReactNode; onEdit: () => void }) {
  return (
    <div className="border rounded-md p-3">
      <div className="flex items-center justify-between mb-1">
        <div className="font-medium text-xs uppercase text-muted-foreground">{title}</div>
        <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={onEdit}>Bewerken</Button>
      </div>
      <div>{children}</div>
    </div>
  );
}
