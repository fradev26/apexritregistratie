import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DriverConfig, PendingRideAction } from '@/types/driver';
import type { DriverRide } from '../useDriverRides';

const { rpc, store } = vi.hoisted(() => ({ rpc: vi.fn(), store: new Map<string, PendingRideAction>() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc,
  functions: { invoke: vi.fn() },
} }));
vi.mock('@/lib/offlineStorage', () => ({
  savePendingTrip: async (value: PendingRideAction) => { store.set(value.id, value); },
  getPendingTrips: async () => [...store.values()],
  deletePendingTrip: async (id: string) => { store.delete(id); },
}));
vi.mock('@/lib/native', () => ({ onNativeReconnectOrResume: () => () => {} }));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
import { useRideActions } from '../useRideActions';
import { syncPendingTrips } from '@/lib/chironApi';

const config: DriverConfig = { companyId: 'company-a', driverId: 'driver-a', vehicleId: 'vehicle-a', bestuurderspasnummer: '', nummerplaat: '', kboNummer: '', bedrijfsnaam: '', chauffeurNaam: '', hasApiConnection: true, hasVehicleAssignment: true };
const ride: DriverRide = { id: 'ride-a', ritnummer: 'test', ride_status: 'assigned', driver_id: 'driver-a', vehicle_id: 'vehicle-a', customer_id: null, pickup_address: 'Brussels', dropoff_address: null, pickup_time: null, price_eur: 10, payment_method: 'cash', contractnummer: null, contractant: null, assigned_at: null, start_time: null, arrived_at: null, completed_at: null, created_at: '', chiron_status: null, accumulated_km: null, last_gps_lat: null, last_gps_lng: null, last_gps_at: null };
const context = { config, isOnline: false, position: { latitude: 50.85, longitude: 4.35 } };

describe('billing gate and offline ride actions', () => {
  beforeEach(() => { store.clear(); rpc.mockReset(); });

  it('queues an offline start when there is no confirmed block and rechecks it on reconnection', async () => {
    const { result } = renderHook(() => useRideActions({ ...context, billingBlocked: false }));
    await act(async () => { expect(await result.current.start(ride)).toBe(true); });
    expect([...store.values()][0].action).toMatchObject({ kind: 'start', rideId: 'ride-a' });
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ data: {}, error: null });
    expect((await syncPendingTrips()).synced).toBe(1);
    expect(rpc).toHaveBeenCalledWith('start_ride', expect.objectContaining({ _ride_id: 'ride-a', _offline: true }));
    expect(store.size).toBe(0);
  });

  it('refuses an offline start for a confirmed blocked company', async () => {
    const { result } = renderHook(() => useRideActions({ ...context, billingBlocked: true }));
    await act(async () => { expect(await result.current.start(ride)).toBe(false); });
    expect(store.size).toBe(0);
  });

  it('still queues completion for a confirmed blocked company', async () => {
    const { result } = renderHook(() => useRideActions({ ...context, billingBlocked: true }));
    await act(async () => { expect(await result.current.complete({ ...ride, ride_status: 'started' }, { priceEur: 10, paymentMethod: 'cash', afstandKm: 1 })).toBe(true); });
    expect([...store.values()][0].action.kind).toBe('complete');
  });

  it('retains an offline start as failed if the server rejects billing on replay', async () => {
    const { result } = renderHook(() => useRideActions({ ...context, billingBlocked: false }));
    await act(async () => { await result.current.start(ride); });
    rpc.mockImplementation(async (name: string) => name === 'start_ride' ? { data: null, error: { message: 'BILLING_BLOCKED' } } : { data: {}, error: null });
    expect((await syncPendingTrips()).failed).toBe(1);
    expect([...store.values()][0]).toMatchObject({ status: 'failed', errorMessage: 'BILLING_BLOCKED' });
  });
});