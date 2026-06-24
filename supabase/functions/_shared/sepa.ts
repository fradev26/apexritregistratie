// Shared SEPA mandate helpers.
// Single source of truth: any external SEPA call MUST go through requireActiveMandate
// so that an invalid or missing mandate fails uniformly with SEPA_MANDATE_MISSING_OR_NOT_SYNCED.

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

export const SEPA_MISSING_CODE = "SEPA_MANDATE_MISSING_OR_NOT_SYNCED";
export const SEPA_MISSING_MESSAGE = "SEPA mandate missing or not synced";

export interface ActiveSepaMandate {
  id: string;
  mandate_reference: string;
  billit_mandate_id: string | null;
  iban: string;
  account_holder_name: string;
  status: string;
  signed_at: string | null;
}

export class SepaMandateMissingError extends Error {
  code = SEPA_MISSING_CODE;
  reason: string;
  constructor(reason: string) {
    super(SEPA_MISSING_MESSAGE);
    this.name = "SepaMandateMissingError";
    this.reason = reason;
  }
}

const REFERENCE_REGEX = /^[A-Z0-9-]+$/;
const REFERENCE_MAX_LEN = 35;

export function isValidMandateReference(ref: string | null | undefined): ref is string {
  if (!ref) return false;
  if (ref.length === 0 || ref.length > REFERENCE_MAX_LEN) return false;
  return REFERENCE_REGEX.test(ref);
}

export async function requireActiveMandate(
  admin: SupabaseClient,
  companyId: string,
  preferredMandateId?: string | null,
): Promise<ActiveSepaMandate> {
  if (!companyId) throw new SepaMandateMissingError("company_id_missing");

  const query = preferredMandateId
    ? admin
        .from("sepa_mandates")
        .select("id, mandate_reference, billit_mandate_id, iban, account_holder_name, status, signed_at")
        .eq("id", preferredMandateId)
        .maybeSingle()
    : admin
        .from("sepa_mandates")
        .select("id, mandate_reference, billit_mandate_id, iban, account_holder_name, status, signed_at")
        .eq("company_id", companyId)
        .eq("status", "active")
        .maybeSingle();

  const { data, error } = await query;
  if (error) throw new SepaMandateMissingError(`db_error:${error.message}`);
  if (!data) throw new SepaMandateMissingError("no_mandate");
  if (data.status !== "active") throw new SepaMandateMissingError(`status_${data.status}`);
  if (!isValidMandateReference(data.mandate_reference as string | null)) {
    throw new SepaMandateMissingError("invalid_reference");
  }

  return {
    id: data.id as string,
    mandate_reference: data.mandate_reference as string,
    billit_mandate_id: (data.billit_mandate_id as string | null) ?? null,
    iban: data.iban as string,
    account_holder_name: data.account_holder_name as string,
    status: data.status as string,
    signed_at: (data.signed_at as string | null) ?? null,
  };
}

/**
 * Generates the next canonical mandate reference via the DB function
 * `generate_sepa_mandate_reference`. Performs one retry on unique-violation
 * race (concurrent mandate creation).
 */
export async function generateMandateReference(
  admin: SupabaseClient,
  companyId: string,
): Promise<string> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await admin.rpc("generate_sepa_mandate_reference", {
      p_company_id: companyId,
    });
    if (!error && typeof data === "string" && isValidMandateReference(data)) {
      return data;
    }
    if (error && /prefix_not_configured/.test(error.message)) {
      throw new Error("prefix_not_configured");
    }
    if (error && /company_not_found/.test(error.message)) {
      throw new Error("company_not_found");
    }
    // else: retry once (unique race / transient)
  }
  throw new Error("mandate_reference_generation_failed");
}
