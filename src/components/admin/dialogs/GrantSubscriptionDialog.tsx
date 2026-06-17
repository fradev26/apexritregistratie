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
import { Loader2, CheckCircle2, AlertTriangle, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  presetCompanyId?: string;
}

type UserMode = "existing" | "new";
type CompanyMode = "existing" | "new";

interface ManagerHit {
  user_id: string;
  email: string;
  display_name: string | null;
  company_id: string | null;
  company_name: string | null;
  email_confirmed: boolean;
}

const ERROR_MESSAGES: Record<string, string> = {
  email_exists: "Een gebruiker met dit e-mailadres bestaat al — kies 'Bestaande user koppelen'.",
  stripe_active: "Dit bedrijf heeft een actief Stripe-abonnement. Manueel abonnement niet mogelijk.",
  manual_active: "Bestaand handmatig abonnement actief. Vink 'Vervangen' aan om verder te gaan.",
  plan_inactive: "Gekozen plan is niet langer actief.",
  forbidden: "Alleen platform admins kunnen dit uitvoeren.",
  user_not_found: "Gebruiker niet gevonden.",
  company_not_found: "Bedrijf niet gevonden.",
  user_create_failed: "Aanmaken gebruiker mislukt.",
  company_create_failed: "Aanmaken bedrijf mislukt.",
  invalid_input: "Ongeldige invoer — controleer alle velden.",
};

export function GrantSubscriptionDialog({ open, onOpenChange, presetCompanyId }: Props) {
  const [step, setStep] = useState(1);

  // Step 1
  const [userMode, setUserMode] = useState<UserMode>("existing");
  const [companyMode, setCompanyMode] = useState<CompanyMode>("existing");
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<ManagerHit | null>(null);
  const [newUser, setNewUser] = useState({ email: "", name: "", phone: "" });
  const [emailCheck, setEmailCheck] = useState<{ checking: boolean; exists?: boolean }>({ checking: false });
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [newCompany, setNewCompany] = useState({ name: "", kboNumber: "", btwNumber: "" });

  // Step 2
  const [planId, setPlanId] = useState("");
  const [vehicleCount, setVehicleCount] = useState(1);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [reason, setReason] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(false);

  // Step 3
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: true; user_id: string; company_id: string; email_sent: boolean; subscription: any } | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setTimeout(() => {
        setStep(1);
        setUserMode("existing"); setCompanyMode(presetCompanyId ? "existing" : "existing");
        setSearch(""); setSelectedUser(null);
        setNewUser({ email: "", name: "", phone: "" });
        setSelectedCompanyId(presetCompanyId ?? ""); setNewCompany({ name: "", kboNumber: "", btwNumber: "" });
        setPlanId(""); setVehicleCount(1); setStartsAt(""); setEndsAt(""); setReason("");
        setReplaceExisting(false); setSubmitting(false); setResult(null); setErrorCode(null);
        setEmailCheck({ checking: false });
      }, 200);
    } else if (presetCompanyId) {
      setSelectedCompanyId(presetCompanyId);
    }
  }, [open, presetCompanyId]);

  // Plans
  const { data: plans = [] } = useQuery({
    queryKey: ["pricing-plans-admin"],
    queryFn: async () => {
      const { data, error } = await supabase.from("pricing_plans").select("*").eq("is_active", true).order("min_vehicles");
      if (error) throw error;
      return data || [];
    },
    enabled: open,
  });

  // Companies (for selection)
  const { data: companies = [] } = useQuery({
    queryKey: ["companies-mini"],
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("id, name, stripe_subscription_id, subscription_status, subscription_source, manual_status").order("name");
      if (error) throw error;
      return data || [];
    },
    enabled: open,
  });

  // Search managers
  const { data: managerHits = [], isFetching: searching } = useQuery({
    queryKey: ["admin-search-managers", search],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_search_managers", { _query: search });
      if (error) throw error;
      return (data || []) as ManagerHit[];
    },
    enabled: open && userMode === "existing",
  });

  // Live email-exists check for new user
  useEffect(() => {
    if (userMode !== "new" || !newUser.email || !/^\S+@\S+\.\S+$/.test(newUser.email)) {
      setEmailCheck({ checking: false });
      return;
    }
    setEmailCheck({ checking: true });
    const t = setTimeout(async () => {
      const { data, error } = await supabase.functions.invoke("admin-check-email", { body: { email: newUser.email } });
      if (error) { setEmailCheck({ checking: false }); return; }
      setEmailCheck({ checking: false, exists: !!data?.exists });
    }, 500);
    return () => clearTimeout(t);
  }, [newUser.email, userMode]);

  // When existing user is selected, auto-lock company if they have one
  useEffect(() => {
    if (selectedUser?.company_id) {
      setCompanyMode("existing");
      setSelectedCompanyId(selectedUser.company_id);
    }
  }, [selectedUser]);

  // Validation
  const userValid = userMode === "existing"
    ? !!selectedUser
    : !!newUser.email && !!newUser.name && /^\S+@\S+\.\S+$/.test(newUser.email) && emailCheck.exists === false;

  const companyValid = companyMode === "existing"
    ? !!selectedCompanyId
    : !!newCompany.name && !!newCompany.kboNumber;

  const subscriptionValid = !!planId && vehicleCount >= 1;

  const canNextFromStep1 = userValid && companyValid;
  const canSubmit = canNextFromStep1 && subscriptionValid;

  const targetCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId),
    [companies, selectedCompanyId]
  );

  const stripeActiveWarning = targetCompany?.stripe_subscription_id &&
    ["active", "past_due"].includes(targetCompany.subscription_status || "");
  const manualActiveWarning = targetCompany?.subscription_source === "manual" && targetCompany?.manual_status === "active";

  async function submit() {
    setSubmitting(true);
    setErrorCode(null);
    const body: any = {
      user: userMode === "existing"
        ? { mode: "existing", userId: selectedUser!.user_id }
        : { mode: "new", email: newUser.email, name: newUser.name, phone: newUser.phone || null },
      company: companyMode === "existing"
        ? { mode: "existing", companyId: selectedCompanyId }
        : { mode: "new", name: newCompany.name, kboNumber: newCompany.kboNumber, btwNumber: newCompany.btwNumber || null },
      subscription: {
        planId,
        vehicleCount,
        startsAt: startsAt || null,
        endsAt: endsAt || null,
        reason: reason || null,
      },
      replaceExisting,
    };
    const { data, error } = await supabase.functions.invoke("admin-grant-subscription", { body });
    setSubmitting(false);
    if (error || data?.error) {
      const code = (data?.error as string) || "internal";
      setErrorCode(code);
      if (code === "manual_active") setReplaceExisting(false);
      return;
    }
    setResult(data);
  }

  async function resendEmail() {
    if (!result) return;
    const { error } = await supabase.functions.invoke("admin-resend-setup-email", {
      body: { userId: result.user_id, companyId: result.company_id },
    });
    if (error) toast.error("Verzenden mislukt"); else toast.success("E-mail opnieuw verzonden");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Abonnement toekennen</DialogTitle>
          <DialogDescription>
            Stap {step} van 3 — {step === 1 ? "Gebruiker & bedrijf" : step === 2 ? "Abonnement" : "Bevestigen"}
          </DialogDescription>
        </DialogHeader>

        {/* SUCCESS STATE */}
        {result && (
          <div className="space-y-4">
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Klaar!</AlertTitle>
              <AlertDescription>
                Account aangemaakt · {result.email_sent ? "Reset-mail verzonden" : "⚠ Reset-mail mislukt"} ·
                Abonnement actief{result.subscription?.ends_at ? ` tot ${new Date(result.subscription.ends_at).toLocaleDateString("nl-BE")}` : " (onbeperkt)"}.
              </AlertDescription>
            </Alert>
            <div className="flex gap-2">
              <Button onClick={() => onOpenChange(false)}>Sluiten</Button>
              {!result.email_sent && (
                <Button variant="outline" onClick={resendEmail}>
                  <Mail className="mr-2 h-4 w-4" /> Mail opnieuw versturen
                </Button>
              )}
            </div>
          </div>
        )}

        {/* STEP 1 */}
        {!result && step === 1 && (
          <div className="space-y-6">
            <div>
              <Label className="mb-2 block">Gebruiker</Label>
              <Tabs value={userMode} onValueChange={(v) => setUserMode(v as UserMode)}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="existing">Bestaande user</TabsTrigger>
                  <TabsTrigger value="new">Nieuwe user</TabsTrigger>
                </TabsList>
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
                <TabsContent value="new" className="space-y-3 pt-3">
                  <div>
                    <Label htmlFor="newEmail">E-mail *</Label>
                    <Input id="newEmail" type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
                    {emailCheck.checking && <p className="text-xs text-muted-foreground mt-1"><Loader2 className="inline h-3 w-3 animate-spin mr-1" />Controleren...</p>}
                    {emailCheck.exists === true && <p className="text-xs text-destructive mt-1">⚠ Email bestaat al</p>}
                    {emailCheck.exists === false && newUser.email && <p className="text-xs text-green-600 mt-1">✓ Beschikbaar</p>}
                  </div>
                  <div>
                    <Label htmlFor="newName">Naam *</Label>
                    <Input id="newName" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="newPhone">Telefoon (optioneel)</Label>
                    <Input id="newPhone" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} />
                  </div>
                  <p className="text-xs text-muted-foreground">De gebruiker ontvangt automatisch een reset-mail om hun wachtwoord in te stellen.</p>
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
                    <TabsTrigger value="existing">Bestaand</TabsTrigger>
                    <TabsTrigger value="new">Nieuw bedrijf</TabsTrigger>
                  </TabsList>
                  <TabsContent value="existing" className="pt-3">
                    <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                      <SelectTrigger><SelectValue placeholder="Kies bedrijf..." /></SelectTrigger>
                      <SelectContent>
                        {companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TabsContent>
                  <TabsContent value="new" className="space-y-3 pt-3">
                    <div><Label>Naam *</Label><Input value={newCompany.name} onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })} /></div>
                    <div><Label>KBO nummer *</Label><Input value={newCompany.kboNumber} onChange={(e) => setNewCompany({ ...newCompany, kboNumber: e.target.value })} /></div>
                    <div><Label>BTW (optioneel)</Label><Input value={newCompany.btwNumber} onChange={(e) => setNewCompany({ ...newCompany, btwNumber: e.target.value })} /></div>
                  </TabsContent>
                </Tabs>
              )}
            </div>

            {stripeActiveWarning && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>Dit bedrijf heeft een actief Stripe-abonnement. Annuleer dit eerst in Stripe.</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* STEP 2 */}
        {!result && step === 2 && (
          <div className="space-y-4">
            <div>
              <Label>Plan *</Label>
              <Select value={planId} onValueChange={setPlanId}>
                <SelectTrigger><SelectValue placeholder="Kies een plan..." /></SelectTrigger>
                <SelectContent>
                  {plans.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} — €{p.price_per_vehicle}/voertuig ({p.min_vehicles}{p.max_vehicles ? `-${p.max_vehicles}` : "+"} voertuigen)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Aantal voertuigen *</Label>
              <Input type="number" min={1} value={vehicleCount} onChange={(e) => setVehicleCount(Math.max(1, parseInt(e.target.value) || 1))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Startdatum</Label>
                <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                <p className="text-xs text-muted-foreground mt-1">Leeg = nu</p>
              </div>
              <div>
                <Label>Einddatum (optioneel)</Label>
                <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                <p className="text-xs text-muted-foreground mt-1">Leeg = onbeperkt</p>
              </div>
            </div>
            <div>
              <Label>Reden (audit)</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Bijv: Pilootklant Q2 2026..." />
            </div>
            {manualActiveWarning && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="space-y-2">
                  <div>Dit bedrijf heeft al een actief handmatig abonnement.</div>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={replaceExisting} onCheckedChange={(v) => setReplaceExisting(!!v)} />
                    Bestaand abonnement vervangen
                  </label>
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* STEP 3 */}
        {!result && step === 3 && (
          <div className="space-y-4">
            <div className="border rounded-md p-4 space-y-2 text-sm">
              <div><strong>Gebruiker:</strong> {userMode === "existing" ? selectedUser?.email : `${newUser.email} (nieuw)`}</div>
              <div><strong>Bedrijf:</strong> {companyMode === "existing" ? companies.find(c => c.id === selectedCompanyId)?.name : `${newCompany.name} (nieuw)`}</div>
              <div><strong>Plan:</strong> {plans.find((p: any) => p.id === planId)?.name} × {vehicleCount} voertuig(en)</div>
              <div><strong>Periode:</strong> {startsAt || "Nu"} → {endsAt || "Onbeperkt"}</div>
              {reason && <div><strong>Reden:</strong> {reason}</div>}
            </div>
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Wat gebeurt er bij toekennen?</AlertTitle>
              <AlertDescription className="text-xs space-y-1">
                <div>• Lifecycle wordt geforceerd naar <code>active_paid_subscription</code>.</div>
                <div>• <code>activation_source = 'admin_grant'</code> — de "Je bent live!" pop-up wordt overgeslagen.</div>
                <div>• Geen Stripe-factuur; manueel beheer via deze tool.</div>
                <div>• Logged in <code>subscription_activations</code> + audit trail.</div>
              </AlertDescription>
            </Alert>
            {errorCode && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Mislukt</AlertTitle>
                <AlertDescription>{ERROR_MESSAGES[errorCode] || errorCode}</AlertDescription>
                {errorCode === "manual_active" && (
                  <label className="flex items-center gap-2 text-sm mt-2">
                    <Checkbox checked={replaceExisting} onCheckedChange={(v) => setReplaceExisting(!!v)} />
                    Bestaand abonnement vervangen en opnieuw proberen
                  </label>
                )}
              </Alert>
            )}
          </div>
        )}

        {!result && (
          <DialogFooter className="gap-2">
            {step > 1 && <Button variant="outline" onClick={() => setStep(step - 1)} disabled={submitting}>Terug</Button>}
            {step === 1 && (
              <Button onClick={() => setStep(2)} disabled={!canNextFromStep1 || !!stripeActiveWarning}>Volgende</Button>
            )}
            {step === 2 && (
              <Button onClick={() => setStep(3)} disabled={!subscriptionValid}>Volgende</Button>
            )}
            {step === 3 && (
              <Button onClick={submit} disabled={!canSubmit || submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {errorCode ? <><RefreshCw className="mr-2 h-4 w-4" /> Opnieuw proberen</> : "Toekennen"}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
