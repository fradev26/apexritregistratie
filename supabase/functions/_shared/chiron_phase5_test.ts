import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { planChironNotifications, SUPPORT_EMAIL, type NotifyCandidate, type NotifyKind } from './chiron-notify.ts';

const NOW = new Date('2026-10-01T10:07:00Z');
const c = (kind: NotifyKind, extra: Partial<NotifyCandidate> = {}): NotifyCandidate => ({
  company_id: 'co1', company_name: 'Taxi A', contact_email: 'manager@a.be', kind,
  item_key: `${kind}-${extra.ritnummer ?? 'R1'}`, ritnummer: 'R1', message_type: 'aankomst',
  error_codes: null, error_message: null, deadline: new Date(NOW.getTime() + 3600_000).toISOString(), last_batch_at: null, ...extra,
});
const to = (kind: NotifyKind) => planChironNotifications([c(kind)], NOW).mails[0].recipients.map((r) => r.email);

Deno.test('pending >15 min → enkel manager', () => assertEquals(to('pending_stale'), ['manager@a.be']));
Deno.test('needs_correction → manager, met NL uitleg uit de foutcodetabel', () => {
  const m = planChironNotifications([c('needs_correction', { error_codes: ['CH1400'] })], NOW).mails[0];
  assertEquals(m.recipients.map((r) => r.email), ['manager@a.be']);
  assert(m.items[0].explanation[0].startsWith('CH1400: '));
  assert(m.items[0].explanation[0].length > 'CH1400: '.length);
});
Deno.test('rejected → manager', () => assertEquals(to('rejected'), ['manager@a.be']));
Deno.test('failed_config → manager + admin', () => assertEquals(to('failed_config'), ['manager@a.be', SUPPORT_EMAIL]));
Deno.test('escalatie na 3 dagen → manager + admin', () => assertEquals(to('escalated'), ['manager@a.be', SUPPORT_EMAIL]));
Deno.test('expired na 5 dagen → manager + admin', () => assertEquals(to('expired'), ['manager@a.be', SUPPORT_EMAIL]));
Deno.test('rit zonder aankomst <24u → manager', () => assertEquals(to('missing_arrival_due'), ['manager@a.be']));

Deno.test('bundeling: één mail per bedrijf met lijst van ritten', () => {
  const r = planChironNotifications([
    c('needs_correction', { ritnummer: 'R2' }), c('pending_stale', { ritnummer: 'R1' }),
    c('rejected', { company_id: 'co2', contact_email: 'b@b.be', ritnummer: 'X' }),
  ], NOW);
  assertEquals(r.mails.length, 2);
  const a = r.mails.find((m) => m.companyId === 'co1')!;
  assertEquals(a.items.map((i) => i.ritnummer), ['R1', 'R2']);
  assertEquals(a.records.length, 2);
});

Deno.test('tweede run binnen het kwartier → geen mail (throttle)', () => {
  const first = planChironNotifications([c('needs_correction')], NOW);
  assertEquals(first.mails.length, 1);
  const later = new Date(NOW.getTime() + 5 * 60_000);
  const second = planChironNotifications([c('pending_stale', { last_batch_at: NOW.toISOString() })], later);
  assertEquals(second.mails.length, 0);
  assertEquals(second.skipped[0].reason, 'throttled');
});
Deno.test('zelfde kwartier → zelfde idempotency key (geen dubbele verzending bij race)', () => {
  const a = planChironNotifications([c('failed_config')], NOW).mails[0];
  const b = planChironNotifications([c('failed_config')], new Date(NOW.getTime() + 60_000)).mails[0];
  assertEquals(a.recipients.map((r) => r.idempotencyKey), b.recipients.map((r) => r.idempotencyKey));
});
Deno.test('na 15 min mag een nieuwe bundel', () => {
  const r = planChironNotifications([c('pending_stale', { last_batch_at: new Date(NOW.getTime() - 16 * 60_000).toISOString() })], NOW);
  assertEquals(r.mails.length, 1);
});
Deno.test('geen manager-mail en geen admin-soort → overgeslagen', () => {
  const r = planChironNotifications([c('pending_stale', { contact_email: null })], NOW);
  assertEquals(r.skipped[0].reason, 'no_recipient');
});

Deno.test('auto-close: rit zonder aankomst (nieuw) → manager', () => assertEquals(to('missing_arrival_open'), ['manager@a.be']));
