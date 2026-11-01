import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBillingGate, type BillingGate } from '../useBillingGate';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc,
  channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
  removeChannel: vi.fn(),
} }));
vi.mock('@/lib/native', () => ({ onAppReturn: () => () => {} }));

const ok: BillingGate = { state: 'ok', deadline: null, grace_started_at: null, notice_sent_at: null, exempt: false };
const failure = { data: null, error: { message: 'Failed to fetch' } };

describe('driver billing connectivity', () => {
  beforeEach(() => rpc.mockReset());
  afterEach(() => vi.useRealTimers());

  it('does not turn an offline first request into a confirmed block', async () => {
    rpc.mockResolvedValue(failure);
    const { result } = renderHook(() => useBillingGate('company-a'));
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.gate).toBeNull();
    expect(result.current.gate?.state === 'blocked').toBe(false);
  });

  it('retains the last successful decision after a failed refresh', async () => {
    rpc.mockResolvedValueOnce({ data: ok, error: null }).mockResolvedValue(failure);
    const { result } = renderHook(() => useBillingGate('company-a'));
    await waitFor(() => expect(result.current.gate).toEqual(ok));
    await act(async () => { await result.current.refresh(); });
    expect(result.current.error).toBe(true);
    expect(result.current.gate).toEqual(ok);
  });

  it('retains a confirmed block when the connection fails', async () => {
    rpc.mockResolvedValueOnce({ data: { ...ok, state: 'blocked' }, error: null }).mockRejectedValue(new TypeError('Failed to fetch'));
    const { result } = renderHook(() => useBillingGate('company-a'));
    await waitFor(() => expect(result.current.gate?.state).toBe('blocked'));
    await act(async () => { await result.current.refresh(); });
    expect(result.current.gate?.state).toBe('blocked');
    expect(result.current.error).toBe(true);
  });

  it('expires a confirmed fourteen-day grace deadline even offline', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-14T10:35:00Z'));
    rpc.mockResolvedValueOnce({ data: { ...ok, state: 'grace', grace_started_at: '2026-10-31T10:35:01Z', deadline: '2026-11-14T10:35:01Z' }, error: null }).mockResolvedValue(failure);
    const { result } = renderHook(() => useBillingGate('company-a'));
    await act(async () => {});
    expect(result.current.gate?.state).toBe('grace');
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(result.current.gate?.state).toBe('blocked');
  });
});