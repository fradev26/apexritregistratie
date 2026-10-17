/**
 * Demo companies (Apple review). For is_demo companies nothing may ever leave towards
 * Chiron (production, test or OAuth), billing providers or e-mail. Callers check this
 * BEFORE any network call. Unknown/error → treated as not-demo only when the row exists;
 * a lookup error is treated as demo=false so real companies are never silently muted.
 */
// deno-lint-ignore no-explicit-any
type Db = any;

export async function isDemoCompany(db: Db, companyId: string | null | undefined): Promise<boolean> {
  if (!companyId) return false;
  const { data } = await db.from('companies').select('is_demo').eq('id', companyId).maybeSingle();
  return data?.is_demo === true;
}

export const DEMO_BLOCKED = { success: false, code: 'DEMO_COMPANY', error: 'Niet beschikbaar voor een demobedrijf.' };
