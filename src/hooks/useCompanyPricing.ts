/**
 * Hook voor prijsconfiguratie van een bedrijf.
 *
 * - Laadt de actieve config uit `company_pricing_config` (één rij per company).
 * - Geeft veilige defaults wanneer er nog geen config is + waarschuwt 1× in console
 *   (per tenant detecteerbaar via de globale fetch interceptor → client_error_logs).
 * - `save()` doet een upsert op company_id; de unique partial index in de DB
 *   garandeert dat er nooit duplicate actieve rijen ontstaan.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_PRICING,
  type PricingConfig,
} from "@/lib/pricing";

interface PricingRow {
  id: string;
  company_id: string;
  start_fee_eur: number | string;
  price_per_km: number | string;
  price_per_min: number | string;
  min_price_eur: number | string;
  is_active: boolean;
  updated_at: string;
}

export interface SavePricingInput {
  startFeeEur: number;
  pricePerKm: number;
  pricePerMin: number;
  minPriceEur: number;
}

interface UseCompanyPricingResult {
  config: PricingConfig;
  rowId: string | null;
  isLoading: boolean;
  isFallback: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  save: (input: SavePricingInput) => Promise<{ ok: boolean; error?: string }>;
}

const toNumber = (v: number | string): number =>
  typeof v === "number" ? v : Number.parseFloat(v);

const rowToConfig = (row: PricingRow): PricingConfig => ({
  startFeeEur: toNumber(row.start_fee_eur),
  pricePerKm: toNumber(row.price_per_km),
  pricePerMin: toNumber(row.price_per_min),
  minPriceEur: toNumber(row.min_price_eur),
});

// Per company maximaal 1× warnen per sessie
const warnedCompanies = new Set<string>();

export function useCompanyPricing(
  companyId: string | null | undefined,
): UseCompanyPricingResult {
  const [config, setConfig] = useState<PricingConfig>(DEFAULT_PRICING);
  const [rowId, setRowId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isFallback, setIsFallback] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const lastCompanyId = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!companyId) {
      setIsLoading(false);
      setConfig(DEFAULT_PRICING);
      setIsFallback(true);
      return;
    }
    setIsLoading(true);
    setError(null);

    const { data, error: dbError } = await supabase
      .from("company_pricing_config")
      .select("id, company_id, start_fee_eur, price_per_km, price_per_min, min_price_eur, is_active, updated_at")
      .eq("company_id", companyId)
      .eq("is_active", true)
      .maybeSingle();

    if (dbError) {
      setError(dbError.message);
      setConfig(DEFAULT_PRICING);
      setIsFallback(true);
      setRowId(null);
    } else if (!data) {
      // Geen config → veilige defaults + warning (per tenant 1×)
      if (!warnedCompanies.has(companyId)) {
        warnedCompanies.add(companyId);
        // eslint-disable-next-line no-console
        console.warn("[pricing] using fallback for company", companyId);
      }
      setConfig(DEFAULT_PRICING);
      setIsFallback(true);
      setRowId(null);
    } else {
      setConfig(rowToConfig(data as PricingRow));
      setIsFallback(false);
      setRowId(data.id);
    }

    setIsLoading(false);
  }, [companyId]);

  useEffect(() => {
    if (lastCompanyId.current === companyId) return;
    lastCompanyId.current = companyId ?? null;
    void load();
  }, [companyId, load]);

  const save = useCallback(
    async (input: SavePricingInput) => {
      if (!companyId) return { ok: false, error: "Geen actief bedrijf" };

      const payload = {
        company_id: companyId,
        start_fee_eur: Math.round(input.startFeeEur * 100) / 100,
        price_per_km: Math.round(input.pricePerKm * 100) / 100,
        price_per_min: Math.round(input.pricePerMin * 100) / 100,
        min_price_eur: Math.round(input.minPriceEur * 100) / 100,
        is_active: true,
        updated_at: new Date().toISOString(),
      };

      // Upsert via update-or-insert pad (geen DB-onConflict beschikbaar zonder
      // unique constraint op (company_id) zonder where; we doen het manueel).
      let dbError = null;
      if (rowId) {
        const { error: updErr } = await supabase
          .from("company_pricing_config")
          .update(payload)
          .eq("id", rowId);
        dbError = updErr;
      } else {
        const { data, error: insErr } = await supabase
          .from("company_pricing_config")
          .insert(payload)
          .select("id")
          .maybeSingle();
        dbError = insErr;
        if (data?.id) setRowId(data.id);
      }

      if (dbError) {
        return { ok: false, error: dbError.message };
      }

      setConfig({
        startFeeEur: payload.start_fee_eur,
        pricePerKm: payload.price_per_km,
        pricePerMin: payload.price_per_min,
        minPriceEur: payload.min_price_eur,
      });
      setIsFallback(false);
      return { ok: true };
    },
    [companyId, rowId],
  );

  return { config, rowId, isLoading, isFallback, error, refresh: load, save };
}
