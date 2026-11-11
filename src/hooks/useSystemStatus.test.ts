import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { useSystemStatus } from './useSystemStatus';

beforeEach(() => {
  vi.stubGlobal('AbortSignal', { timeout: vi.fn(() => new AbortController().signal) });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('health warm-up and transport errors', () => {
  it('discards the first probe and displays independent database timing from the second', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ status: 503, json: async () => ({ status: 'unavailable', db_ms: 5000 }) })
      .mockResolvedValue({ status: 200, json: async () => ({ status: 'ok', db_ms: 42 }) });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useSystemStatus());
    expect(result.current.components).toEqual([]);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.overall).toBe('operational');
    expect(result.current.components.find(component => component.name === 'database')?.latency).toBe(42);
  });
  it.each([new TypeError('Network failure'), new DOMException('Timeout', 'TimeoutError')])('network failure or timeout is an outage', async error => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error));
    const { result } = renderHook(() => useSystemStatus());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.overall).toBe('outage');
    expect(result.current.components.find(component => component.name === 'api')?.status).toBe('outage');
  });
});