/**
 * Dialog waarmee een chauffeur zelf een rit aanmaakt.
 * - Klantkeuze: bestaand uit lijst (zoekbaar) OF nieuw (snelle inline create)
 *   OF anoniem (geen klant) voor straat-hails.
 * - Adressen: pickup + dropoff (vrij tekstveld, optioneel pre-filled van klantvoorkeur).
 * - Rit wordt aangemaakt met status 'assigned' en driver_id = self.
 *   Chauffeur start hem daarna via Mijn Ritten lijst.
 *
 * Gebruikt zod voor input-validatie client-side; RLS + DB constraints serverside.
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, UserPlus, User, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCustomers, type Customer } from "@/hooks/useCustomers";
import { generateRitnummer } from "@/lib/chironApi";
import type { DriverConfig } from "@/types/driver";
import { toast } from "sonner";

const newCustomerSchema = z.object({
  name: z.string().trim().min(1, "Naam vereist").max(100),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  email: z.string().trim().email("Ongeldig e-mailadres").max(255).optional().or(z.literal("")),
});

const rideSchema = z.object({
  pickup_address: z.string().trim().min(1, "Ophaaladres vereist").max(255),
  dropoff_address: z.string().trim().max(255).optional().or(z.literal("")),
  pickup_time: z.string().optional(),
});

type Mode = "existing" | "new" | "anonymous";

interface Props {
  open: boolean;
  onClose: () => void;
  config: DriverConfig;
  onCreated?: () => void;
}

export function NewRideDialog({ open, onClose, config, onCreated }: Props) {
  const { t } = useTranslation();
  const { customers, search, setSearch, create: createCustomer, loading } = useCustomers(config.companyId);

  const [mode, setMode] = useState<Mode>("existing");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // New customer fields
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");

  // Ride fields
  const [pickupAddress, setPickupAddress] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Reset on open
  useEffect(() => {
    if (open) {
      setMode("existing");
      setSelectedCustomer(null);
      setNewName("");
      setNewPhone("");
      setNewEmail("");
      setPickupAddress("");
      setDropoffAddress("");
      setPickupTime("");
      setSearch("");
      setSubmitting(false);
    }
  }, [open, setSearch]);

  // Pre-fill addresses from selected customer
  useEffect(() => {
    if (selectedCustomer) {
      if (selectedCustomer.default_pickup_address && !pickupAddress) {
        setPickupAddress(selectedCustomer.default_pickup_address);
      }
      if (selectedCustomer.default_dropoff_address && !dropoffAddress) {
        setDropoffAddress(selectedCustomer.default_dropoff_address);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomer]);

  const canSubmit = useMemo(() => {
    if (!pickupAddress.trim()) return false;
    if (mode === "existing" && !selectedCustomer) return false;
    if (mode === "new" && !newName.trim()) return false;
    return !submitting;
  }, [mode, selectedCustomer, newName, pickupAddress, submitting]);

  const handleSubmit = async () => {
    // Validate ride fields
    const rideParse = rideSchema.safeParse({
      pickup_address: pickupAddress,
      dropoff_address: dropoffAddress,
      pickup_time: pickupTime,
    });
    if (!rideParse.success) {
      toast.error(rideParse.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      let customerId: string | null = null;

      if (mode === "existing") {
        customerId = selectedCustomer?.id ?? null;
      } else if (mode === "new") {
        const parse = newCustomerSchema.safeParse({
          name: newName,
          phone: newPhone,
          email: newEmail,
        });
        if (!parse.success) {
          toast.error(parse.error.issues[0].message);
          return;
        }
        const created = await createCustomer({
          name: parse.data.name,
          phone: parse.data.phone || undefined,
          email: parse.data.email || undefined,
        });
        if (!created) {
          toast.error(t("driver.newRide.customerCreateFailed"));
          return;
        }
        customerId = created.id;
      }
      // mode === "anonymous": customerId stays null

      const ritnummer = generateRitnummer();
      const pickupIso = pickupTime ? new Date(pickupTime).toISOString() : null;

      const { error } = await supabase.from("rides").insert({
        ritnummer,
        company_id: config.companyId,
        driver_id: config.driverId,
        vehicle_id: config.vehicleId || null,
        customer_id: customerId,
        pickup_address: pickupAddress.trim(),
        dropoff_address: dropoffAddress.trim() || null,
        pickup_time: pickupIso,
        ride_status: "assigned",
        assigned_at: new Date().toISOString(),
        created_by: (await supabase.auth.getUser()).data.user?.id,
        created_by_role: "driver",
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(t("driver.newRide.created"));
      onCreated?.();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !submitting && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{t("driver.newRide.title")}</DialogTitle>
          <DialogDescription>{t("driver.newRide.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 -mx-6 px-6">
          {/* Klantkeuze */}
          <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="existing">{t("driver.newRide.existingCustomer")}</TabsTrigger>
              <TabsTrigger value="new">{t("driver.newRide.newCustomer")}</TabsTrigger>
              <TabsTrigger value="anonymous">{t("driver.newRide.anonymous")}</TabsTrigger>
            </TabsList>

            <TabsContent value="existing" className="space-y-3 mt-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t("driver.newRide.searchCustomer")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              {selectedCustomer ? (
                <div className="flex items-center justify-between p-3 rounded-md border bg-accent">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{selectedCustomer.name}</p>
                    {selectedCustomer.phone && (
                      <p className="text-xs text-muted-foreground">{selectedCustomer.phone}</p>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedCustomer(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <ScrollArea className="h-48 rounded-md border">
                  {loading ? (
                    <p className="p-4 text-sm text-muted-foreground text-center">{t("common.loading")}</p>
                  ) : customers.length === 0 ? (
                    <p className="p-4 text-sm text-muted-foreground text-center">
                      {t("driver.newRide.noCustomers")}
                    </p>
                  ) : (
                    <ul className="divide-y">
                      {customers.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedCustomer(c)}
                            className="w-full text-left p-3 hover:bg-accent transition-colors flex items-center gap-3"
                          >
                            <User className="h-4 w-4 text-muted-foreground shrink-0" />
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
              )}
            </TabsContent>

            <TabsContent value="new" className="space-y-3 mt-3">
              <div className="space-y-2">
                <Label htmlFor="cust-name">{t("driver.newRide.customerName")} *</Label>
                <Input id="cust-name" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={100} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label htmlFor="cust-phone">{t("driver.newRide.customerPhone")}</Label>
                  <Input
                    id="cust-phone"
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    maxLength={30}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cust-email">{t("driver.newRide.customerEmail")}</Label>
                  <Input
                    id="cust-email"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    maxLength={255}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <UserPlus className="h-3 w-3" /> {t("driver.newRide.willBeAdded")}
              </p>
            </TabsContent>

            <TabsContent value="anonymous" className="mt-3">
              <p className="text-sm text-muted-foreground p-3 rounded-md border bg-muted/30">
                {t("driver.newRide.anonymousHint")}
              </p>
            </TabsContent>
          </Tabs>

          {/* Adressen + tijd */}
          <div className="space-y-3 pt-2 border-t">
            <div className="space-y-2">
              <Label htmlFor="pickup">{t("driver.newRide.pickupAddress")} *</Label>
              <Input
                id="pickup"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                maxLength={255}
                placeholder={t("driver.newRide.pickupPlaceholder")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dropoff">{t("driver.newRide.dropoffAddress")}</Label>
              <Input
                id="dropoff"
                value={dropoffAddress}
                onChange={(e) => setDropoffAddress(e.target.value)}
                maxLength={255}
                placeholder={t("driver.newRide.dropoffPlaceholder")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pickup-time">{t("driver.newRide.pickupTime")}</Label>
              <Input
                id="pickup-time"
                type="datetime-local"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">{t("driver.newRide.pickupTimeHint")}</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {submitting ? t("common.saving") : t("driver.newRide.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
