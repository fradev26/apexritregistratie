import { describe, expect, it } from 'vitest';
import { TRIAL_DAYS, btwFromKbo, firstChargeDate, normalizeKbo, readSignupPlan, signupVehicleCount } from '../signupPlan';
import { checkoutOptions } from '../../../supabase/functions/_shared/billingRemediation';

describe('signup rules', () => {
  it('new subscriptions receive exactly seven trial days', () => {
    expect(checkoutOptions(false).trial_period_days).toBe(7);
  });
  it('mandatory billing remediation has no trial', () => {
    expect(checkoutOptions(true)).not.toHaveProperty('trial_period_days');
  });
  it.each(['starter', 'team', 'professional', 'enterprise'])('preserves the %s yearly share link', plan => {
    expect(readSignupPlan(new URLSearchParams(`plan=${plan}&billing=yearly`))).toEqual({ plan, billing: 'yearly' });
  });
  it('defaults to Starter and monthly without a chosen plan', () => {
    expect(readSignupPlan(new URLSearchParams())).toEqual({ plan: 'starter', billing: 'monthly' });
    expect(readSignupPlan(new URLSearchParams('plan=onbekend')).plan).toBe('starter');
  });
  it('selected tiers initialize the correct minimum quantity', () => {
    expect(['starter', 'team', 'professional', 'enterprise'].map(plan => signupVehicleCount(plan as 'starter' | 'team' | 'professional' | 'enterprise'))).toEqual([1, 2, 6, 11]);
  });
  it.each(['BE 1022.876.282', '1022 876 282', '1022.876.282', '1022876282'])('normalizes %s without dropping digits', input => {
    expect(normalizeKbo(input)).toBe('1022876282');
  });
  it('does not silently remove invalid letters', () => {
    expect(normalizeKbo('BE 1022x876282')).toBe('1022x876282');
  });
});
describe('signup helpers for a lighter form', () => {
  it('derives the Belgian VAT number from the KBO number', () => {
    expect(btwFromKbo('1022.876.282')).toBe('BE1022876282');
    expect(btwFromKbo('BE 1022876282')).toBe('BE1022876282');
    expect(btwFromKbo('12345')).toBeNull();
  });
  it('first charge date matches the Stripe trial length', () => {
    expect(TRIAL_DAYS).toBe(checkoutOptions(false).trial_period_days);
    expect(firstChargeDate('nl', new Date('2026-12-02T10:00:00Z'))).toBe('9 december');
    expect(firstChargeDate('en', new Date('2026-12-02T10:00:00Z'))).toBe('9 December');
  });
});
