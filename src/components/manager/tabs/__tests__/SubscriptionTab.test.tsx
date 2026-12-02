import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// Per-test company row returned by every `companies` query.
let companyRow: Record<string, unknown> = {};
let subscribed = false;
const invoke = vi.fn();

const builder = (table: string) => {
  const result = () =>
    table === 'pricing_plans'
      ? { data: [{ id: 'p1', name: 'Starter', min_vehicles: 1, max_vehicles: 1, price_per_vehicle: 69.95 }], error: null }
      : { data: companyRow, error: null };
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order']) b[m] = () => b;
  b.maybeSingle = () => Promise.resolve(result());
  b.then = (res: (v: unknown) => unknown) => Promise.resolve(result()).then(res);
  return b;
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (t: string) => builder(t),
    rpc: vi.fn(),
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
  },
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, d?: unknown, o?: Record<string, unknown>) => {
      const text = typeof d === 'string' ? d : k;
      const vars = (typeof d === 'object' ? d : o) as Record<string, unknown> | undefined;
      return vars ? text.replace(/\{\{(\w+)\}\}/g, (_, v) => String(vars[v] ?? '')) : text;
    },
    i18n: { language: 'nl' },
  }),
}));
vi.mock('@/hooks/useSubscription', () => ({
  useSubscription: () => ({
    isLoading: false, subscribed, tierName: 'Starter', vehicleCount: 1, billingCycle: 'monthly',
    isInternal: false, checkSubscription: vi.fn(),
  }),
}));
vi.mock('@/hooks/useLifecycleState', () => ({
  useLifecycleState: () => ({ userFacingState: 'active', paymentStatus: null, currentPeriodEnd: null, refetch: vi.fn() }),
}));
vi.mock('@/hooks/useBillingProvider', () => ({ useBillingProvider: () => ({ provider: 'stripe' }) }));
vi.mock('@/hooks/useBillingDetails', () => ({
  useBillingDetails: () => ({ data: { has_address: true, vat_number: 'BE0987654493' } }),
}));
vi.mock('@/components/manager/subscription/TrialBanner', () => ({ TrialBanner: () => <div data-testid="trial-banner" /> }));
vi.mock('@/components/manager/subscription/PaymentOverdueBanner', () => ({ PaymentOverdueBanner: () => null }));
vi.mock('@/components/manager/subscription/StripeInvoicesList', () => ({ StripeInvoicesList: () => null }));
vi.mock('@/components/manager/billing/BillingDetailsDialog', () => ({ BillingDetailsDialog: () => null }));
vi.mock('@/components/manager/subscription/CancelSubscriptionWizard', () => ({ CancelSubscriptionWizard: () => null }));

import { SubscriptionTab } from '../SubscriptionTab';

const renderTab = () =>
  render(<SubscriptionTab companyId="c1" hasSelectedPlan={false} onPlanSelected={vi.fn()} />);

describe('SubscriptionTab', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it('keeps the trial button clickable and points to the terms instead of silently doing nothing', async () => {
    subscribed = false;
    companyRow = { requires_payment_method: true, selected_plan_id: 'p1', estimated_vehicles: 1, billing_cycle: 'monthly', subscription_status: null };
    renderTab();
    const start = await screen.findByRole('button', { name: /Start 7-daagse gratis trial/i });
    await waitFor(() => expect(start).not.toBeDisabled());
    fireEvent.click(start);
    expect(await screen.findByTestId('terms-error')).toHaveTextContent('Vink eerst de voorwaarden aan.');
    const box = document.getElementById('terms')!;
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).toBe(box);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('shows a running trial as a trial, never as "active, you pay automatically"', async () => {
    subscribed = true;
    companyRow = { subscription_status: 'trialing', trial_ends_at: '2026-12-09T12:16:31Z', cancel_at_period_end: false, stripe_subscription_id: 'sub_1' };
    renderTab();
    await waitFor(() => expect(screen.getByTestId('subscription-card')).toHaveAttribute('data-state', 'trial'));
    expect(screen.getByText('Proefabonnement')).toBeInTheDocument();
    expect(screen.getByText(/loopt tot 9 december 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/U betaalt automatisch/)).toBeNull();
    expect(screen.getByTestId('trial-banner')).toBeInTheDocument();
  });

  it('shows one state after stopping a trial: no banner, no separate "Opgezegd" alert', async () => {
    subscribed = true;
    companyRow = { subscription_status: 'trialing', trial_ends_at: '2026-12-09T12:16:31Z', cancel_at_period_end: true, stripe_subscription_id: 'sub_1' };
    renderTab();
    await waitFor(() => expect(screen.getByTestId('subscription-card')).toHaveAttribute('data-state', 'trialStopped'));
    expect(screen.getByText('Proef gestopt')).toBeInTheDocument();
    expect(screen.getByText('Uw proef eindigt op 9 december 2026. Er wordt niets afgeschreven.')).toBeInTheDocument();
    expect(screen.queryByTestId('trial-banner')).toBeNull();
    expect(screen.queryByTestId('cancel-scheduled')).toBeNull();
    expect(screen.queryByText(/U betaalt automatisch/)).toBeNull();
  });
});
