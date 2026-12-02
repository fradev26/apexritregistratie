import { describe, it, expect } from 'vitest';
import i18next from 'i18next';
import nl from '@/i18n/locales/nl.json';
import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';
import { subscriptionCardState, checkoutReturnMessage, formatBelgianDate } from '../subscriptionDisplay';

describe('subscriptionCardState', () => {
  it('never shows a running or stopped trial as an active paid subscription', () => {
    expect(subscriptionCardState({ status: 'trialing', cancelAtPeriodEnd: false, isStripeBilled: true })).toBe('trial');
    expect(subscriptionCardState({ status: 'trialing', cancelAtPeriodEnd: true, isStripeBilled: true })).toBe('trialStopped');
  });

  it('separates active, cancelling and manual billing', () => {
    expect(subscriptionCardState({ status: 'active', cancelAtPeriodEnd: false, isStripeBilled: true })).toBe('active');
    expect(subscriptionCardState({ status: 'active', cancelAtPeriodEnd: true, isStripeBilled: true })).toBe('activeCancelling');
    expect(subscriptionCardState({ status: null, cancelAtPeriodEnd: false, isStripeBilled: false })).toBe('manual');
  });
});

describe('checkoutReturnMessage', () => {
  const fmt = (iso: string) => formatBelgianDate(iso, 'nl');

  it('says no payment was taken during a trial, with the trial end date', () => {
    expect(checkoutReturnMessage('trialing', '2026-12-09T12:16:31Z', fmt)).toEqual({
      key: 'manager.subscription.paymentMethodRegistered',
      date: '9 december 2026',
    });
  });

  it('falls back to a dateless trial message and keeps the paid message for active subscriptions', () => {
    expect(checkoutReturnMessage('trialing', null, fmt).key).toBe('manager.subscription.paymentMethodRegisteredNoDate');
    expect(checkoutReturnMessage('active', '2026-12-09T12:16:31Z', fmt).key).toBe('manager.subscription.paymentSuccess');
  });
});

describe('subscription copy in all languages', () => {
  const keys = [
    'common.retry',
    'manager.subscription.termsRequiredHint',
    'manager.subscription.paymentMethodRegistered',
    'manager.subscription.paymentMethodRegisteredNoDate',
    'manager.subscription.trialSubscriptionTitle',
    'manager.subscription.trialSubscriptionText',
    'manager.subscription.trialStoppedTitle',
    'manager.subscription.trialStoppedText',
    'manager.subscription.cancellingDescription',
  ];

  it.each([['nl', nl], ['en', en], ['fr', fr]])('%s has every new key and no "Betaling ontvangen" during a trial', async (lng, res) => {
    const i = i18next.createInstance();
    await i.init({ lng, resources: { [lng]: { translation: res } } });
    for (const k of keys) expect(i.exists(k), `${lng}:${k}`).toBe(true);
    expect(i.t('manager.subscription.paymentMethodRegistered', { date: 'X' })).not.toMatch(/ontvangen|received|reçu/i);
  });

  it('uses singular and plural vehicle labels', async () => {
    const i = i18next.createInstance();
    await i.init({ lng: 'nl', resources: { nl: { translation: nl } } });
    expect(i.t('pricing.vehicleLabel', { count: 1 })).toBe('voertuig');
    expect(i.t('pricing.vehicleLabel', { count: 2 })).toBe('voertuigen');
    expect(i.t('manager.pricing.vehiclesSingular', { count: 1 })).toBe('1 voertuig');
    expect(i.t('common.retry')).toBe('Opnieuw proberen');
  });
});
