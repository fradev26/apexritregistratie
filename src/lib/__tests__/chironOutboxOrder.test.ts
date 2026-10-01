import { describe, it, expect, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { sortPendingActions, parseRpcError } from '../chironApi';
import type { PendingRideAction } from '@/types/driver';

const item = (kind: 'start' | 'complete', ts: string, rideId = 'r1'): PendingRideAction => ({
  id: `${ts}_${kind}_${rideId}`,
  timestamp: ts,
  retryCount: 0,
  action: kind === 'start'
    ? { kind, rideId, ts, lat: 51, lng: 3 }
    : { kind, rideId, ts, lat: 51, lng: 3, afstandKm: 1, prijsEur: 10, betaalwijze: 'cash' },
});

describe('offline wachtrij (T17)', () => {
  it('vertrek vóór aankomst, ook als id alfabetisch andersom sorteert', () => {
    const a = item('complete', '2026-09-25T10:20:00.000Z');
    const v = item('start', '2026-09-25T10:00:00.000Z');
    expect(sortPendingActions([a, v]).map((i) => i.action.kind)).toEqual(['start', 'complete']);
  });
  it('bij gelijk tijdstip eerst start', () => {
    const ts = '2026-09-25T10:00:00.000Z';
    expect(sortPendingActions([item('complete', ts), item('start', ts)])[0].action.kind).toBe('start');
  });
  it('meerdere ritten chronologisch', () => {
    const list = [
      item('complete', '2026-09-25T12:00:00.000Z', 'b'),
      item('start', '2026-09-25T11:00:00.000Z', 'b'),
      item('complete', '2026-09-25T10:30:00.000Z', 'a'),
      item('start', '2026-09-25T10:00:00.000Z', 'a'),
    ];
    expect(sortPendingActions(list).map((i) => `${i.action.rideId}:${i.action.kind}`))
      .toEqual(['a:start', 'a:complete', 'b:start', 'b:complete']);
  });
});

describe('RPC-foutcodes', () => {
  it('herkent gate-codes', () => {
    expect(parseRpcError('PAYMENT_OVERDUE: niet betaald').code).toBe('PAYMENT_OVERDUE');
    expect(parseRpcError('NO_PRODUCTION_CONNECTION: geen koppeling').code).toBe('NO_PRODUCTION_CONNECTION');
    expect(parseRpcError('iets anders').code).toBeUndefined();
  });
});
