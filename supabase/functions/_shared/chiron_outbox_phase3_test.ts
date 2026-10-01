import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { backoffMinutes, processOutboxRow, type OutboxRow } from './chiron-outbox.ts';

Deno.test('backoff 1/2/5/15/30 dan elk uur', () => {
  assertEquals([1, 2, 3, 4, 5, 6, 9].map(backoffMinutes), [1, 2, 5, 15, 30, 60, 60]);
});

// Minimale fake DB die updates op chiron_outbox registreert.
function fakeDb() {
  const updates: Record<string, unknown>[] = [];
  const chain: any = {
    select: () => chain, eq: () => chain, in: () => chain, maybeSingle: async () => ({ data: null }),
    update: (p: Record<string, unknown>) => { updates.push(p); return chain; },
    insert: async () => ({}),
  };
  return { updates, db: { from: () => chain, rpc: async () => ({ data: [] }) } };
}

const row = (age: number): OutboxRow => ({
  id: 'o1', company_id: 'c1', ride_id: null, ritnummer: 'R1', message_type: 'vertrek', environment: 'production',
  payload: {}, request_body: null, broncreatiedatum: new Date(Date.now() - age).toISOString(),
  state: 'sending', attempts: 1, escalated_at: null,
});

Deno.test('T11: ouder dan 5 dagen → expired, niets verzonden', async () => {
  const { db, updates } = fakeDb();
  const r = await processOutboxRow(db, row(6 * 86400_000), undefined);
  assertEquals(r.state, 'expired');
  assertEquals(updates[0].state, 'expired');
});

Deno.test('geen productie-credentials → failed_config, geen retry + escalatie na 3 dagen', async () => {
  const { db, updates } = fakeDb();
  const r = await processOutboxRow(db, row(4 * 86400_000), undefined);
  assertEquals(r.state, 'failed_config');
  assertEquals(r.retryable, false);
  assertEquals(typeof updates[0].escalated_at, 'string');
});
