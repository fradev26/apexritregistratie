import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { hasArrivalTimeLeft, notificationWithinDeadline } from './arrival-deadline.ts';
import { planChironNotifications, type NotifyCandidate } from './chiron-notify.ts';

Deno.test('ride_open send deadline is strictly start plus five days', () => {
  const start = '2026-10-26T09:58:00Z';
  const deadline = Date.parse('2026-10-31T09:58:00Z');
  assertEquals(hasArrivalTimeLeft(start, deadline - 1), true);
  assertEquals(hasArrivalTimeLeft(start, deadline), false);
  assertEquals(hasArrivalTimeLeft(start, deadline + 1), false);
  assertEquals(hasArrivalTimeLeft(null, deadline), false);
});

for (const kind of ['missing_arrival_open', 'missing_arrival_due'] as const) {
  Deno.test(`${kind} cannot be sent at or after its deadline`, () => {
    const deadline = '2026-10-31T09:58:00Z';
    const now = Date.parse(deadline);
    assertEquals(notificationWithinDeadline(kind, deadline, now - 1), true);
    assertEquals(notificationWithinDeadline(kind, deadline, now), false);
    assertEquals(notificationWithinDeadline(kind, deadline, now + 1), false);
    const candidate: NotifyCandidate = { company_id: 'co1', company_name: null, contact_email: 'test@example.invalid',
      kind, item_key: 'one', ritnummer: 'one', message_type: 'aankomst', error_codes: null,
      error_message: null, deadline, last_batch_at: null };
    assertEquals(planChironNotifications([candidate], new Date(now)).mails.length, 0);
  });
}

Deno.test('unrelated Chiron error notifications are not suppressed', () => {
  assertEquals(notificationWithinDeadline('expired', null), true);
});