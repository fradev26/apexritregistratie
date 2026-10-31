import { cleanup, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BillingSetupTab } from './BillingSetupTab';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, functions: { invoke: vi.fn() } } }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const row = { company_id: 'company', name: 'Testbedrijf', state: 'grace', exempt: false, grace_started_at: null, deadline: null, billing_block_after: '2026-10-01T10:10:00Z' };
afterEach(cleanup);
beforeEach(() => rpc.mockReset());

describe('admin billing deadline prerequisites', () => {
  it('prevents deadline editing before a grace start, even with an old override', async () => {
    rpc.mockResolvedValue({ data: [row], error: null });
    render(<BillingSetupTab />);
    const input = await screen.findByLabelText('Deadline: Testbedrijf');
    expect(input).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Deadline opslaan' })).toBeDisabled();
    expect(input).toHaveValue('');
  });

  it('enables deadline editing after grace start and enforces an extension past fourteen days', async () => {
    rpc.mockResolvedValue({ data: [{ ...row, grace_started_at: '2026-10-31T10:10:00Z', deadline: '2026-11-14T10:10:00Z' }], error: null });
    render(<BillingSetupTab />);
    const input = await screen.findByLabelText('Deadline: Testbedrijf') as HTMLInputElement;
    expect(input).toBeEnabled();
    expect(new Date(input.min).toISOString()).toBe('2026-11-14T10:10:01.000Z');
    fireEvent.change(input, { target: { value: '2026-11-01T10:10:00' } });
    const form = input.closest('form');
    if (!form) throw new Error('Expected deadline form');
    fireEvent.submit(form);
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1));
    expect(rpc).not.toHaveBeenCalledWith('admin_set_billing_gate', expect.anything());
  });
});