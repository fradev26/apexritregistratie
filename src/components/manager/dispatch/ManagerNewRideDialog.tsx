/**
 * Manager dispatch: nieuwe rit aanmaken (uitgebreide flow).
 * - Klant: bestaand of nieuw inline
 * - Adressen + ophaaltijd
 * - Geavanceerd (collapsible): voertuig, prijs vooraf, contractnummer/contractant
 * - Smart toewijzing: ranked driver-suggesties (online + dichtsbij), of "naar pool"
 * - Validatie via zod
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, ChevronDown, Hand, User, Circle, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCustomers } from "@/hooks/useCustomers";
import { useDriverSuggestions, type DriverSuggestion } from "@/hooks/useManagerDispatch";
import { useCompanyPricing } from "@/hooks/useCompanyPricing";
import { calculateRidePrice, formatEuro } from "@/lib/pricing";
import { parsePriceInput } from "@/lib/priceInput";
import { PriceInput } from "@/components/ui/price-input";
import { generateRitnummer } from "@/lib/chironApi";
import type { PaymentMethod } from "@/lib/rideStateMachine";
import { AddressAutocomplete } from "@/components/ui/address-autocomplete";
import type { Place } from "@/lib/mapsClient";
import { toast } from "sonner";
import { useCanStartRides } from "@/hooks/useCanStartRides";
import { MissingExploitatieBanner } from "@/components/shared/MissingExploitatieBanner";

const newCustomerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
});

const rideSchema = z.object({
  pickup_address: z.string().trim().min(1).max(255),
  dropoff_address: z.string().trim().max(255).optional().or(z.literal("")),
  pickup_time: z.string().optional(),
  price_eur: z.number().min(0).optional().nullable(),
  contractnummer: z.string().trim().max(60).optional().or(z.literal("")),
  contractant: z.string().trim().max(120).optional().or(z.literal("")),
});

interface Vehicle {
  id: string;
  nummerplaat: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  companyId: string;
  onCreated?: () => void;
}

type CustomerMode = "existing" | "new" | "anonymous";

export function ManagerNewRideDialog({ open, onClose, companyId, onCreated }: Props) {
  const { t } = useTranslation();
  const { customers, search, setSearch, create: createCustomer, loading: customersLoading } =
    useCustomers(companyId);
  const { suggestions, loading: suggLoading, refetch: refetchSuggestions } = useDriverSuggestions(
    companyId,
  );
  const { config: pricing } = useCompanyPricing(companyId);
  const suggestedPrice = useMemo(() => calculateRidePrice(pricing, 0, 0), [pricing]);
  const { canStartRides, loading: gateLoading } = useCanStartRides(companyId);

  // Klant
  const [customerMode, setCustomerMode] = useState<CustomerMode>("existing");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");

  // Rit
  const [pickupPlace, setPickupPlace] = useState<Place | null>(null);
  const [dropoffPlace, setDropoffPlace] = useState<Place | null>(null);
  const [pickupTime, setPickupTime] = useState("");
  const pickupAddress = pickupPlace?.address ?? "";
  const dropoffAddress = dropoffPlace?.address ?? "";

  // Toewijzing
  const [assignmentMode, setAssignmentMode] = useState<"driver" | "pool">("driver");
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);

  // Geavanceerd
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [priceEur, setPriceEur] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("");
  const [contractnummer, setContractnummer] = useState("");
  const [contractant, setContractant] = useState("");

  const [submitting, setSubmitting] = useState(false);

  // Reset on open
  useEffect(() => {
    if (open) {
      setCustomerMode("existing");
      setSelectedCustomerId(null);
      setNewName("");
      setNewPhone("");
      setNewEmail("");
      setPickupPlace(null);
      setDropoffPlace(null);
      setPickupTime("");
      setAssignmentMode("driver");
      setSelectedDriverId(null);
      setAdvancedOpen(false);
      setSelectedVehicleId(null);
      setPriceEur(suggestedPrice > 0 ? suggestedPrice.toFixed(2) : "");
      setPaymentMethod("");
      setContractnummer("");
      setContractant("");
      setSubmitting(false);
      setSearch("");
      refetchSuggestions();
    }
  }, [open, setSearch, refetchSuggestions]);

  // Load vehicles when advanced opens
  useEffect(() => {
    if (!advancedOpen || !companyId || vehicles.length > 0) return;
    supabase
      .from("vehicles")
      .select("id,nummerplaat")
      .eq("company_id", companyId)
      .eq("status", "active")
      .order("nummerplaat", { ascending: true })
      .then(({ data }) => setVehicles((data ?? []) as Vehicle[]));
  }, [advancedOpen, companyId, vehicles.length]);

  // Auto-fill vehicle when driver selected (if their assignment is known)
  useEffect(() => {
    if (!selectedDriverId) return;
    const driver = suggestions.find((s) => s.driver_id === selectedDriverId);
    if (driver?.vehicle_id) setSelectedVehicleId(driver.vehicle_id);
  }, [selectedDriverId, suggestions]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );

  // Pre-fill from selected customer (overschrijft bij klantwissel)
  useEffect(() => {
    if (!selectedCustomer) return;
    // Adresvoorvulling vereist geldige coords; manager selecteert via autocomplete.

    if (selectedCustomer.contract_number) {
      setContractnummer(selectedCustomer.contract_number);
      // Open advanced section automatisch bij contract klant
      setAdvancedOpen(true);
    }
    if (selectedCustomer.contract_party) {
      setContractant(selectedCustomer.contract_party);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomer?.id]);

  const canSubmit = useMemo(() => {
    if (submitting) return false;
    if (!canStartRides) return false;
    if (!pickupAddress.trim()) return false;
    if (customerMode === "existing" && !selectedCustomerId) return false;
    if (customerMode === "new" && !newName.trim()) return false;
    if (assignmentMode === "driver" && !selectedDriverId) return false;
    return true;
  }, [submitting, canStartRides, pickupAddress, customerMode, selectedCustomerId, newName, assignmentMode, selectedDriverId]);

  const handleSubmit = async () => {
    if (!canStartRides) {
      toast.error(t("common.missingExploitatie.title"), {
        description: t("common.missingExploitatie.description"),
      });
      return;
    }
    let priceNum: number | null = null;
    if (priceEur.trim()) {
      const parsedPrice = parsePriceInput(priceEur);
      if (!parsedPrice.ok) {
        toast.error(t("common.price.invalidFormat"));
        return;
      }
      priceNum = parsedPrice.value;
      if (parsedPrice.formatted !== priceEur) setPriceEur(parsedPrice.formatted);
    }
    const parse = rideSchema.safeParse({
      pickup_address: pickupAddress,
      dropoff_address: dropoffAddress,
      pickup_time: pickupTime,
      price_eur: priceNum,
      contractnummer,
      contractant,
    });
    if (!parse.success) {
      toast.error(parse.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      let customerId: string | null = null;

      if (customerMode === "existing") {
        customerId = selectedCustomerId;
      } else if (customerMode === "new") {
        const cust = newCustomerSchema.safeParse({ name: newName, phone: newPhone, email: newEmail });
        if (!cust.success) {
          toast.error(cust.error.issues[0].message);
          return;
        }
        const created = await createCustomer({
          name: cust.data.name,
          phone: cust.data.phone || undefined,
          email: cust.data.email || undefined,
        });
        if (!created.data) {
          toast.error(t("manager.dispatch.customerCreateFailed"));
          return;
        }
        customerId = created.data.id;
      }

      const driverId = assignmentMode === "driver" ? selectedDriverId : null;
      const driverInfo = driverId ? suggestions.find((s) => s.driver_id === driverId) : null;
      const vehicleId = selectedVehicleId || driverInfo?.vehicle_id || null;

      const ritnummer = generateRitnummer();

      const { error } = await supabase.from("rides").insert({
        ritnummer,
        company_id: companyId,
        driver_id: driverId,
        vehicle_id: vehicleId,
        customer_id: customerId,
        pickup_address: pickupAddress.trim(),
        dropoff_address: dropoffAddress.trim() || null,
        pickup_time: pickupTime ? new Date(pickupTime).toISOString() : null,
        ride_status: "assigned", // Hybride: zowel toegewezen als pool zijn 'assigned' (pool = driver_id IS NULL)
        assigned_at: driverId ? new Date().toISOString() : null,
        price_eur: priceNum,
        payment_method: paymentMethod || null,
        contractnummer: contractnummer.trim() || null,
        contractant: contractant.trim() || null,
        created_by: (await supabase.auth.getUser()).data.user?.id,
        created_by_role: "manager",
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(driverId ? t("manager.dispatch.assignedToDriver") : t("manager.dispatch.sentToPool"));
      onCreated?.();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !submitting && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{t("manager.dispatch.newRideTitle")}</DialogTitle>
          <DialogDescription>{t("manager.dispatch.newRideDescription")}</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-5 -mx-6 px-6">
          {!gateLoading && !canStartRides && (
            <MissingExploitatieBanner
              variant="manager"
              onAction={() => {
                onClose();
                window.location.assign("/manager?tab=company");
              }}
            />
          )}
          {/* Klant */}
          <section>
            <h3 className="text-sm font-semibold mb-2">{t("manager.dispatch.customer")}</h3>
            <Tabs value={customerMode} onValueChange={(v) => setCustomerMode(v as CustomerMode)}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="existing">{t("driver.newRide.existingCustomer")}</TabsTrigger>
                <TabsTrigger value="new">{t("driver.newRide.newCustomer")}</TabsTrigger>
                <TabsTrigger value="anonymous">{t("driver.newRide.anonymous")}</TabsTrigger>
              </TabsList>
              <TabsContent value="existing" className="space-y-2 mt-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder={t("driver.newRide.searchCustomer")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <ScrollArea className="h-40 rounded-md border">
                  {customersLoading ? (
                    <p className="p-3 text-sm text-muted-foreground text-center">{t("common.loading")}</p>
                  ) : customers.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground text-center">{t("driver.newRide.noCustomers")}</p>
                  ) : (
                    <ul className="divide-y">
                      {customers.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedCustomerId(c.id)}
                            className={`w-full text-left p-3 hover:bg-accent transition-colors flex items-center gap-3 ${
                              selectedCustomerId === c.id ? "bg-accent" : ""
                            }`}
                          >
                            <User className="h-4 w-4 text-muted-foreground" />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">{c.name}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {[c.phone, c.company_name].filter(Boolean).join(" · ")}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </ScrollArea>
              </TabsContent>
              <TabsContent value="new" className="space-y-3 mt-3">
                <div className="space-y-2">
                  <Label htmlFor="m-cust-name">{t("driver.newRide.customerName")} *</Label>
                  <Input id="m-cust-name" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={100} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                    <Label htmlFor="m-cust-phone">{t("driver.newRide.customerPhone")}</Label>
                    <Input id="m-cust-phone" type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} maxLength={30} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="m-cust-email">{t("driver.newRide.customerEmail")}</Label>
                    <Input id="m-cust-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} maxLength={255} />
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="anonymous" className="mt-3">
                <p className="text-sm text-muted-foreground p-3 rounded-md border bg-muted/30">
                  {t("driver.newRide.anonymousHint")}
                </p>
              </TabsContent>
            </Tabs>
          </section>

          {/* Adressen + tijd */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">{t("manager.dispatch.routeAndTime")}</h3>
            <div className="space-y-2">
              <Label htmlFor="m-pickup">{t("driver.newRide.pickupAddress")} *</Label>
              <AddressAutocomplete
                id="m-pickup"
                value={pickupPlace}
                onChange={setPickupPlace}
                placeholder={t("driver.newRide.pickupAddress")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-dropoff">{t("driver.newRide.dropoffAddress")}</Label>
              <AddressAutocomplete
                id="m-dropoff"
                value={dropoffPlace}
                onChange={setDropoffPlace}
                placeholder={t("driver.newRide.dropoffAddress")}
                showMyLocation={false}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-time">{t("driver.newRide.pickupTime")}</Label>
              <Input id="m-time" type="datetime-local" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} />
            </div>
          </section>

          {/* Toewijzing */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">{t("manager.dispatch.assignment")}</h3>
            <Tabs value={assignmentMode} onValueChange={(v) => setAssignmentMode(v as "driver" | "pool")}>
              <TabsList className="grid grid-cols-2">
                <TabsTrigger value="driver">{t("manager.dispatch.assignDriver")}</TabsTrigger>
                <TabsTrigger value="pool"><Hand className="h-3.5 w-3.5 mr-1" />{t("manager.dispatch.toPool")}</TabsTrigger>
              </TabsList>
              <TabsContent value="driver" className="mt-3">
                <ScrollArea className="h-56 rounded-md border">
                  {suggLoading ? (
                    <p className="p-3 text-sm text-muted-foreground text-center">{t("common.loading")}</p>
                  ) : suggestions.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground text-center flex items-center justify-center gap-2">
                      <AlertCircle className="h-4 w-4" /> {t("manager.dispatch.noDrivers")}
                    </p>
                  ) : (
                    <ul className="divide-y">
                      {suggestions.map((s) => (
                        <DriverSuggestionRow
                          key={s.driver_id}
                          suggestion={s}
                          selected={selectedDriverId === s.driver_id}
                          onClick={() => setSelectedDriverId(s.driver_id)}
                        />
                      ))}
                    </ul>
                  )}
                </ScrollArea>
              </TabsContent>
              <TabsContent value="pool" className="mt-3">
                <p className="text-sm text-muted-foreground p-3 rounded-md border bg-muted/30 flex items-start gap-2">
                  <Hand className="h-4 w-4 mt-0.5" />
                  <span>{t("manager.dispatch.poolHint")}</span>
                </p>
              </TabsContent>
            </Tabs>
          </section>

          {/* Geavanceerd */}
          <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between">
                {t("manager.dispatch.advanced")}
                <ChevronDown className={`h-4 w-4 transition-transform ${advancedOpen ? "rotate-180" : ""}`} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-3">
              <div className="space-y-2">
                <Label htmlFor="m-vehicle">{t("manager.dispatch.vehicle")}</Label>
                <Select value={selectedVehicleId ?? ""} onValueChange={(v) => setSelectedVehicleId(v || null)}>
                  <SelectTrigger id="m-vehicle">
                    <SelectValue placeholder={t("manager.dispatch.vehiclePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicles.map((v) => (
                      <SelectItem key={v.id} value={v.id}>{v.nummerplaat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label htmlFor="m-price">{t("manager.dispatch.priceUpfront")}</Label>
                  <PriceInput id="m-price" value={priceEur} onChange={setPriceEur} />
                  {suggestedPrice > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {t("driver.newRide.suggestedFromTariffs", { amount: formatEuro(suggestedPrice) })}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="m-payment">{t("driver.completion.paymentMethod")}</Label>
                  <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
                    <SelectTrigger id="m-payment">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">{t("driver.payment.cash")}</SelectItem>
                      <SelectItem value="card">{t("driver.payment.card")}</SelectItem>
                      <SelectItem value="contract">{t("driver.payment.contract")}</SelectItem>
                      <SelectItem value="app">{t("driver.payment.app")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label htmlFor="m-contractnr">{t("driver.completion.contractNumber")}</Label>
                  <Input id="m-contractnr" value={contractnummer} onChange={(e) => setContractnummer(e.target.value)} maxLength={60} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="m-contractant">{t("driver.completion.contractParty")}</Label>
                  <Input id="m-contractant" value={contractant} onChange={(e) => setContractant(e.target.value)} maxLength={120} />
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>{t("common.cancel")}</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {submitting ? t("common.saving") : t("manager.dispatch.createRide")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DriverSuggestionRow({
  suggestion,
  selected,
  onClick,
}: {
  suggestion: DriverSuggestion;
  selected: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const free = suggestion.is_online && !suggestion.has_active_ride;
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left p-3 hover:bg-accent transition-colors flex items-center gap-3 ${selected ? "bg-accent" : ""}`}
      >
        <Circle
          className={`h-2.5 w-2.5 shrink-0 ${
            free ? "text-success fill-success" : suggestion.is_online ? "text-yellow-500 fill-yellow-500" : "text-muted-foreground fill-muted-foreground"
          }`}
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium truncate">{suggestion.driver_name}</p>
          <p className="text-xs text-muted-foreground truncate">
            {suggestion.nummerplaat ?? t("manager.dispatch.noVehicle")}
            {suggestion.has_active_ride && ` · ${t("manager.dispatch.busy")}`}
            {suggestion.distance_km != null && ` · ${suggestion.distance_km.toFixed(1)} km`}
          </p>
        </div>
        <span className="text-xs text-muted-foreground">
          {free ? t("manager.dispatch.free") : suggestion.is_online ? t("driver.online") : t("driver.offline")}
        </span>
      </button>
    </li>
  );
}
