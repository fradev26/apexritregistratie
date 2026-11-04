import { beforeEach, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ value: false }));
vi.mock('@/lib/native', () => ({ isNative: () => native.value }));
vi.mock('./gtag', () => ({ trackConversion: vi.fn() }));
import { trackConversion } from './gtag';
import { CONVERSIONS, trackPaidSubscription, trackPublicContactSubmitted, trackRegistrationCompleted } from './conversions';
beforeEach(() => { vi.clearAllMocks(); native.value = false; });

it('registration fires only after confirmed server success with reg_ dedupe key', () => {
  trackRegistrationCompleted({ success: false, companyId: 'c1' }, null);
  trackRegistrationCompleted({ success: true }, null);
  trackRegistrationCompleted({ success: true, companyId: 'c1' }, new Error('x'));
  expect(trackConversion).not.toHaveBeenCalled();
  trackRegistrationCompleted({ success: true, companyId: 'c1' }, null);
  expect(trackConversion).toHaveBeenCalledWith('AW-18011519566/0QxwCI-anqsdEM70x4xD', { transactionId: 'c1', dedupeKey: 'reg_c1' });
});

it('contact form fires demo OR contact, never both, and nothing on failure', () => {
  trackPublicContactSubmitted({ success: true }, null, true);
  expect(trackConversion).toHaveBeenCalledTimes(1);
  expect(trackConversion).toHaveBeenLastCalledWith(CONVERSIONS.demoRequested, undefined);
  trackPublicContactSubmitted({ success: true }, null, false);
  expect(trackConversion).toHaveBeenLastCalledWith('AW-18011519566/fWVyCIagnqsdEM70x4xD', undefined);
  trackPublicContactSubmitted({ success: false }, null, false);
  trackPublicContactSubmitted(null, new Error('x'), true);
  expect(trackConversion).toHaveBeenCalledTimes(2);
});

it('paid start needs an active live subscription and passes monthly value in EUR', () => {
  trackPaidSubscription({ subscription_status: 'trialing', stripe_subscription_id: 'sub_1' }, null);
  trackPaidSubscription({ subscription_status: 'active', stripe_subscription_id: 'sub_test_1' }, null);
  trackPaidSubscription({ subscription_status: 'active', stripe_subscription_id: 'sub_1', is_demo: true }, null);
  trackPaidSubscription({ subscription_status: 'active', stripe_subscription_id: 'sub_1' }, null, { isAdminPreview: true });
  trackPaidSubscription({ subscription_status: 'active', stripe_subscription_id: 'sub_1' }, null, { isPlatformAdmin: true });
  expect(trackConversion).not.toHaveBeenCalled();
  trackPaidSubscription({ subscription_status: 'active', stripe_subscription_id: 'sub_1', billing_mrr: 179.85 }, null);
  expect(trackConversion).toHaveBeenLastCalledWith('AW-18011519566/ZhELCMnZsYccEM70x4xD', { transactionId: 'sub_1', dedupeKey: 'paid_sub_1', value: 179.85, currency: 'EUR' });
  trackPaidSubscription({ subscription_status: 'active', stripe_subscription_id: 'sub_2', billing_mrr: null }, null);
  expect(trackConversion).toHaveBeenLastCalledWith(CONVERSIONS.paidSubscriptionStarted, { transactionId: 'sub_2', dedupeKey: 'paid_sub_2' });
});

it('never fires in the native app', () => {
  native.value = true;
  trackRegistrationCompleted({ success: true, companyId: 'c1' }, null);
  trackPublicContactSubmitted({ success: true }, null, true);
  trackPaidSubscription({ subscription_status: 'active', stripe_subscription_id: 'sub_1' }, null);
  expect(trackConversion).not.toHaveBeenCalled();
});
