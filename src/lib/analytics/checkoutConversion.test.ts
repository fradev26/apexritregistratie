import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('@/lib/native', () => ({ isNative: () => false }));
vi.mock('./gtag', () => ({ trackConversion: vi.fn() }));
import { trackConversion } from './gtag';
import { trackVerifiedTrialCheckout } from './checkoutConversion';
beforeEach(() => vi.clearAllMocks());
it('counts only a synced trialing or active subscription with the exact trial label', () => {
 for (const status of ['trialing','active']) trackVerifiedTrialCheckout({synced:true,subscription_status:status,subscription_id:'sub_test'},null);
 expect(trackConversion).toHaveBeenCalledTimes(2);
 expect(trackConversion).toHaveBeenLastCalledWith('AW-18011519566/jYB5CIOgnqsdEM70x4xD',{transactionId:'sub_test',dedupeKey:'trial_sub_test'});
});
it('does not count unsynced, canceled, failed, missing-id or admin results', () => {
 trackVerifiedTrialCheckout({synced:false,subscription_status:'trialing',subscription_id:'sub_test'},null);
 trackVerifiedTrialCheckout({synced:true,subscription_status:'canceled',subscription_id:'sub_test'},null);
 trackVerifiedTrialCheckout({synced:true,subscription_status:'active',subscription_id:'sub_test'},new Error('failure'));
 trackVerifiedTrialCheckout({synced:true,subscription_status:'trialing'},null);
 trackVerifiedTrialCheckout({synced:true,subscription_status:'active',subscription_id:'sub_test'},null,true);
 expect(trackConversion).not.toHaveBeenCalled();
});
