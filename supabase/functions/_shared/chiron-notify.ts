/**
 * Fase 5 — bundeling van Chiron-meldingen per bedrijf (pure logica, testbaar).
 * Bron: RPC get_chiron_notification_candidates (enkel nog niet gemelde items).
 */
import { getChironErrorInfo } from './chiron-error-codes.ts';
import { notificationWithinDeadline } from './arrival-deadline.ts';

export const SUPPORT_EMAIL = 'support@frades.be';
export const BUNDLE_WINDOW_MS = 15 * 60 * 1000;

export type NotifyKind =
  | 'pending_stale' | 'needs_correction' | 'rejected' | 'failed_config'
  | 'escalated' | 'expired' | 'missing_arrival_due' | 'missing_arrival_open' | 'offline_action_rejected' | 'driver_late_completion';

/** Welke soorten gaan ook naar de admin (support). */
export const ADMIN_KINDS: ReadonlySet<NotifyKind> = new Set(['failed_config', 'escalated', 'expired']);

export const KIND_LABELS: Record<NotifyKind, string> = {
  pending_stale: 'Wacht al meer dan 15 minuten op verzending',
  needs_correction: 'Moet gecorrigeerd worden',
  rejected: 'Afgekeurd door Chiron',
  failed_config: 'Chiron-koppeling (credentials) werkt niet',
  escalated: 'Al 3 dagen niet verzonden — escalatie',
  expired: 'Verlopen: na 5 dagen niet meer te verzenden',
  missing_arrival_open: 'Rit zonder aankomst — chauffeur heeft de rit niet afgerond; vul prijs en eindpunt aan',
  missing_arrival_due: 'Rit zonder aankomst — termijn verloopt binnen 24 uur',
  driver_late_completion: 'Chauffeur rondde de rit later af met andere gegevens — bekijk het voorstel bij de rit',
  offline_action_rejected: 'Offline ritactie geweigerd — rit moet manueel gecorrigeerd worden',
};

export interface NotifyCandidate {
  company_id: string;
  company_name: string | null;
  contact_email: string | null;
  kind: NotifyKind;
  item_key: string;
  ritnummer: string;
  message_type: string | null;
  error_codes: string[] | null;
  error_message: string | null;
  deadline: string | null;
  last_batch_at: string | null;
}

export interface MailItem {
  ritnummer: string;
  messageType: string | null;
  kind: NotifyKind;
  label: string;
  explanation: string[];
  deadline: string | null;
}

export interface PlannedMail {
  companyId: string;
  companyName: string;
  batchKey: string;
  recipients: Array<{ email: string; idempotencyKey: string; isAdmin: boolean }>;
  items: MailItem[];
  records: Array<{ company_id: string; kind: NotifyKind; item_key: string; batch_key: string; recipients: string[] }>;
}

export interface PlanResult {
  mails: PlannedMail[];
  skipped: Array<{ companyId: string; reason: 'throttled' | 'no_recipient' }>;
}

/** Nederlandstalige uitleg per foutcode, uit de officiële tabel. */
export function explainCodes(codes: string[] | null, fallback: string | null): string[] {
  const list = (codes ?? []).filter(Boolean);
  if (list.length === 0) return fallback ? [fallback] : [];
  return list.map((c) => {
    const info = getChironErrorInfo(c);
    return `${c}: ${info.message}${info.hint ? ` — ${info.hint}` : ''}`;
  });
}

export function bucketKey(now: Date): number {
  return Math.floor(now.getTime() / BUNDLE_WINDOW_MS);
}

export function planChironNotifications(candidates: NotifyCandidate[], now: Date): PlanResult {
  const byCompany = new Map<string, NotifyCandidate[]>();
  for (const c of candidates) {
    if (!notificationWithinDeadline(c.kind, c.deadline, now.getTime())) continue;
    const list = byCompany.get(c.company_id) ?? [];
    list.push(c);
    byCompany.set(c.company_id, list);
  }
  const mails: PlannedMail[] = [];
  const skipped: PlanResult['skipped'] = [];
  const bucket = bucketKey(now);

  for (const [companyId, list] of byCompany) {
    const last = list[0].last_batch_at ? new Date(list[0].last_batch_at).getTime() : null;
    if (last !== null && now.getTime() - last < BUNDLE_WINDOW_MS) {
      skipped.push({ companyId, reason: 'throttled' });
      continue;
    }
    const manager = list[0].contact_email?.trim() || null;
    const needsAdmin = list.some((c) => ADMIN_KINDS.has(c.kind));
    if (!manager && !needsAdmin) {
      skipped.push({ companyId, reason: 'no_recipient' });
      continue;
    }
    const batchKey = `chiron-alert-${companyId}-${bucket}`;
    const recipients: PlannedMail['recipients'] = [];
    if (manager) recipients.push({ email: manager, idempotencyKey: batchKey, isAdmin: false });
    if (needsAdmin) recipients.push({ email: SUPPORT_EMAIL, idempotencyKey: `${batchKey}-support`, isAdmin: true });
    const emails = recipients.map((r) => r.email);

    const sorted = [...list].sort((a, b) => a.ritnummer.localeCompare(b.ritnummer) || a.kind.localeCompare(b.kind));
    mails.push({
      companyId,
      companyName: list[0].company_name ?? 'Uw bedrijf',
      batchKey,
      recipients,
      items: sorted.map((c) => ({
        ritnummer: c.ritnummer,
        messageType: c.message_type,
        kind: c.kind,
        label: KIND_LABELS[c.kind],
        explanation: c.kind === 'needs_correction' || c.kind === 'rejected' || c.kind === 'failed_config' || c.kind === 'escalated' || c.kind === 'expired'
          ? explainCodes(c.error_codes, c.error_message)
          : [],
        deadline: c.deadline,
      })),
      records: sorted.map((c) => ({ company_id: companyId, kind: c.kind, item_key: c.item_key, batch_key: batchKey, recipients: emails })),
    });
  }
  return { mails, skipped };
}
