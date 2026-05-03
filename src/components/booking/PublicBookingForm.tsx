/**
 * PublicBookingForm — minimal embeddable booking flow.
 *
 * Veiligheid: client krijgt alleen tenant-naam/branding via de edge function
 * (geen auth, geen RLS-bypass). Submit gaat naar dezelfde edge function die
 * server-side de slug → company_id resolved.
 */
import { useEffect, useMemo, useState } from "react";
import { Loader2, CheckCircle2, AlertCircle, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AddressAutocomplete } from "@/components/ui/address-autocomplete";
import { useRoute } from "@/hooks/useRoute";
import { calculateRidePrice, formatEuro, type PricingConfig } from "@/lib/pricing";
import type { Place } from "@/lib/mapsClient";

export interface BookingConfig {
  company_id: string;
  company_name: string;
  enabled: boolean;
  brand_color?: string | null;
  logo_url?: string | null;
  pricing?: {
    start_fee_eur: number;
    price_per_km: number;
    price_per_min: number;
    min_price_eur: number;
  } | null;
}

interface Props {
  slug: string;
  config: BookingConfig;
  endpoint: string;
}

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}
function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function PublicBookingForm({ slug, config, endpoint }: Props) {
  const [pickup, setPickup] = useState<Place | null>(null);
  const [dropoff, setDropoff] = useState<Place | null>(null);
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState(nowTime());
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ ritnummer: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { route, status: routeStatus } = useRoute(pickup, dropoff);

  const pricingCfg: PricingConfig | null = useMemo(() => {
    if (!config.pricing) return null;
    return {
      startFeeEur: Number(config.pricing.start_fee_eur) || 0,
      pricePerKm: Number(config.pricing.price_per_km) || 0,
      pricePerMin: Number(config.pricing.price_per_min) || 0,
      minPriceEur: Number(config.pricing.min_price_eur) || 0,
    };
  }, [config.pricing]);

  const price = useMemo(() => {
    if (!pricingCfg || routeStatus !== "ok" || !route) return null;
    return calculateRidePrice(pricingCfg, route.distanceKm, route.durationMin);
  }, [pricingCfg, route, routeStatus]);

  const canSubmit =
    !submitting && pickup && dropoff && routeStatus === "ok" && date && time && !success;

  // Apply optional brand color via CSS var
  useEffect(() => {
    if (config.brand_color) {
      document.documentElement.style.setProperty("--booking-brand", config.brand_color);
    }
  }, [config.brand_color]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !pickup || !dropoff) return;
    setError(null);
    setSubmitting(true);
    try {
      const pickupIso = new Date(`${date}T${time}`).toISOString();
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          pickup_address: pickup.address,
          pickup_lat: pickup.lat,
          pickup_lng: pickup.lng,
          dropoff_address: dropoff.address,
          dropoff_lat: dropoff.lat,
          dropoff_lng: dropoff.lng,
          pickup_time: pickupIso,
          price_eur: price ?? undefined,
          customer_name: name.trim() || undefined,
          customer_phone: phone.trim() || undefined,
          customer_email: email.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = (json as { error?: string }).error ?? "unknown";
        const map: Record<string, string> = {
          rate_limited: "Te veel boekingen vanaf dit toestel. Probeer het later opnieuw.",
          disabled: "Online boeken is momenteel uitgeschakeld.",
          not_found: "Onbekend bedrijf.",
          invalid_time: "Ongeldige datum/tijd.",
          time_in_past: "Kies een tijdstip in de toekomst.",
        };
        setError(map[code] ?? "Boeking mislukt. Probeer het opnieuw.");
        return;
      }
      setSuccess({ ritnummer: (json as { ritnummer: string }).ritnummer });
    } catch {
      setError("Netwerkfout. Probeer het opnieuw.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="rounded-lg border border-success/30 bg-success/5 p-6 text-center space-y-3">
        <CheckCircle2 className="h-10 w-10 text-success mx-auto" />
        <h2 className="text-lg font-semibold">Boeking bevestigd</h2>
        <p className="text-sm text-muted-foreground">
          Je rit bij <strong>{config.company_name}</strong> is geregistreerd.
        </p>
        <p className="text-xs font-mono bg-muted/40 rounded px-2 py-1 inline-block">
          {success.ritnummer}
        </p>
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSuccess(null);
              setPickup(null);
              setDropoff(null);
              setName("");
              setPhone("");
              setEmail("");
            }}
          >
            Nieuwe boeking
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="pickup">Ophaaladres</Label>
        <AddressAutocomplete
          id="pickup"
          value={pickup}
          onChange={setPickup}
          placeholder="Waar ophalen?"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="dropoff">Bestemming</Label>
        <AddressAutocomplete
          id="dropoff"
          value={dropoff}
          onChange={setDropoff}
          placeholder="Waar naartoe?"
          proximity={pickup ? [pickup.lng, pickup.lat] : undefined}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-2">
          <Label htmlFor="date" className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" /> Datum
          </Label>
          <Input id="date" type="date" value={date} min={todayStr()} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="time">Tijd</Label>
          <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Naam (optioneel)</Label>
          <Input id="name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Telefoon (optioneel)</Label>
          <Input id="phone" type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">E-mail (optioneel)</Label>
        <Input id="email" type="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>

      {price != null && (
        <div className="rounded-md bg-muted/40 px-3 py-2 text-sm flex items-center justify-between">
          <span className="text-muted-foreground">Geschatte prijs</span>
          <span className="font-semibold">€ {formatEuro(price)}</span>
        </div>
      )}
      {!pricingCfg && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5" />
          Prijs wordt na bevestiging berekend door {config.company_name}.
        </p>
      )}

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive flex items-start gap-2">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Button type="submit" disabled={!canSubmit} className="w-full h-11">
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Boek nu"}
      </Button>

      <p className="text-[10px] text-center text-muted-foreground">
        Boeking via APEX Tracker · Geen account nodig
      </p>
    </form>
  );
}
