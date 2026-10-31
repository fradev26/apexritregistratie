import { assertEquals, assertRejects } from 'https://deno.land/std@0.190.0/testing/asserts.ts';
import { syncSubscription } from './stripeSync.ts';

for (const status of ['canceled', 'unpaid', 'active']) {
  Deno.test(`subscription ${status} refreshes billing grace after sync`, async () => {
    const calls: { name: string; args: unknown }[] = [];
    const admin = { rpc: (name: string, args: unknown) => {
      calls.push({ name, args });
      return Promise.resolve({ error: null });
    } } as unknown as Parameters<typeof syncSubscription>[0];
    const sub = { id: 'sub_live', customer: 'cus_live', status, metadata: { company_id: 'company' }, items: { data: [] } } as unknown as Parameters<typeof syncSubscription>[1];
    await syncSubscription(admin, sub);
    assertEquals(calls.map(c => c.name), ['apply_stripe_subscription', 'refresh_billing_grace']);
    assertEquals(calls[1].args, { _company_id: 'company' });
  });
}

Deno.test('billing grace refresh failure is not silently ignored', async () => {
  const admin = { rpc: (name: string) => Promise.resolve({ error: name === 'refresh_billing_grace' ? { code: 'test_error' } : null }) } as unknown as Parameters<typeof syncSubscription>[0];
  const sub = { id: 'sub_live', customer: 'cus_live', status: 'canceled', metadata: { company_id: 'company' }, items: { data: [] } } as unknown as Parameters<typeof syncSubscription>[1];
  await assertRejects(() => syncSubscription(admin, sub), Error, 'Billing grace sync failed: test_error');
});