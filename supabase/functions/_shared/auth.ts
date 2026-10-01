/**
 * Gedeelde toegangscontroles voor edge functions.
 *  - requireCompanyAccess: geldige JWT + company_manager van companyId of platform_admin.
 *  - requireCronSecret:   header x-cron-secret moet gelijk zijn aan de vault-secret 'cron_secret'.
 *  - requireServiceRole:  bearer-token moet de service role key zijn (interne aanroepen).
 *  - requireUser:         geldige JWT; geeft de userId terug.
 *  - getRoles:            alle rollen van een gebruiker.
 * Beide eerste twee geven `null` terug bij succes, of een Response (401/403) bij weigering.
 */
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

type Json = Record<string, unknown>;

function deny(status: number, body: Json, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

/** Escape dynamische waarden voor gebruik in HTML-mails. */
export function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)
  );
}

/** Geldige service role key in de Authorization-header? */
export function isServiceRole(req: Request): boolean {
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!serviceKey) return false;
  if (token === serviceKey) return true;
  // Service role JWT's dragen de rol-claim "service_role".
  try {
    const payload = JSON.parse(atob(token.split('.')[1] ?? ''));
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

/** Weiger tenzij de aanroep intern (service role) gebeurt. */
export function requireServiceRole(req: Request, cors: Record<string, string>): Response | null {
  if (isServiceRole(req)) return null;
  return deny(403, { success: false, error: 'Forbidden: service role vereist' }, cors);
}

/** Geldige JWT? Geeft userId of een Response. */
export async function requireUser(
  req: Request,
  admin: SupabaseClient,
  cors: Record<string, string>,
): Promise<{ userId: string } | Response> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return deny(401, { success: false, error: 'Unauthorized' }, cors);
  const { data, error } = await admin.auth.getUser(authHeader.slice(7));
  if (error || !data?.user) return deny(401, { success: false, error: 'Invalid token' }, cors);
  return { userId: data.user.id };
}

export interface RoleRow {
  role: string;
  company_id: string | null;
}

/** Pure beslissing — apart zodat ze unit-testbaar is. */
export function decideCompanyAccess(roles: RoleRow[], companyId: string): { allowed: boolean; isAdmin: boolean } {
  const isAdmin = roles.some((r) => r.role === 'platform_admin');
  const isManager = roles.some((r) => r.role === 'company_manager' && r.company_id === companyId);
  return { allowed: isAdmin || isManager, isAdmin };
}

export async function requireCompanyAccess(
  req: Request,
  companyId: string | undefined | null,
  admin: SupabaseClient,
  cors: Record<string, string>,
): Promise<CompanyAccessOk | Response> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return deny(401, { success: false, error: 'Unauthorized' }, cors);
  const token = authHeader.slice(7);
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) return deny(401, { success: false, error: 'Invalid token' }, cors);
  if (!companyId) return deny(400, { success: false, error: 'companyId verplicht' }, cors);

  const { data: roles } = await admin.from('user_roles').select('role, company_id').eq('user_id', data.user.id);
  const decision = decideCompanyAccess((roles ?? []) as RoleRow[], companyId);
  if (!decision.allowed) return deny(403, { success: false, error: 'Forbidden' }, cors);
  return { userId: data.user.id, isAdmin: decision.isAdmin };
}

/** Alle rollen van een gebruiker (leeg bij fout). */
export async function getRoles(admin: SupabaseClient, userId: string): Promise<RoleRow[]> {
  const { data } = await admin.from('user_roles').select('role, company_id').eq('user_id', userId);
  return (data ?? []) as RoleRow[];
}

export async function requireCronSecret(
  req: Request,
  admin: SupabaseClient,
  cors: Record<string, string>,
): Promise<Response | null> {
  const provided = req.headers.get('x-cron-secret');
  if (!provided) return deny(401, { error: 'Unauthorized' }, cors);
  const { data, error } = await admin.rpc('verify_cron_secret', { _secret: provided });
  if (error || data !== true) return deny(401, { error: 'Unauthorized' }, cors);
  return null;
}
