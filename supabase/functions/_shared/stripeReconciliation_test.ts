import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { invoiceSubscriptionId, periodEnd, selectSubscription } from './stripeReconciliation.ts';

Deno.test('Basil invoice parent identifies subscription for every invoice event', () => {
  assertEquals(invoiceSubscriptionId({ parent: { subscription_details: { subscription: 'sub_live' } } }), 'sub_live');
  assertEquals(invoiceSubscriptionId({ subscription: { id: 'sub_legacy' } }), 'sub_legacy');
  assertEquals(invoiceSubscriptionId({}), null);
});
Deno.test('Basil subscription period uses earliest item end and supports legacy payloads', () => {
  assertEquals(periodEnd({ items: { data: [{ current_period_end: 200 }, { current_period_end: 100 }] } }), 100);
  assertEquals(periodEnd({ current_period_end: 300, items: { data: [] } }), 300);
  assertEquals(periodEnd({ items: { data: [] } }), null);
});
Deno.test('Reconciliation prefers newest eligible subscription without mutating input or cancelling duplicates', () => {
  const subscriptions = [{ status: 'canceled', created: 300 }, { status: 'active', created: 200 }, { status: 'active', created: 100 }];
  assertEquals(selectSubscription(subscriptions), subscriptions[1]);
  assertEquals(subscriptions.length, 3);
  assertEquals(subscriptions[0].status, 'canceled');
});
Deno.test('Reconciliation syncs ended subscriptions instead of leaving stale trial status', () => {
  assertEquals(selectSubscription([{ status: 'canceled', created: 100 }])?.status, 'canceled');
});