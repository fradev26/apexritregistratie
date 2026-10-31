import { assertEquals } from 'https://deno.land/std@0.190.0/testing/asserts.ts';
import { checkoutOptions, liveCustomerId } from './billingRemediation.ts';
Deno.test('remediation has no trial', () => assertEquals(checkoutOptions(true), {}));
Deno.test('regular signup retains seven day trial', () => assertEquals(checkoutOptions(false).trial_period_days, 7));
Deno.test('test customer is never reused', () => assertEquals(liveCustomerId('cus_test_daybreak'), null));
Deno.test('live customer is retained', () => assertEquals(liveCustomerId('cus_live123'), 'cus_live123'));