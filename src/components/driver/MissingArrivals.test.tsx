import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { MissingArrivals } from './MissingArrivals';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), load: vi.fn(), returnCallback: null as (() => void) | null, removed: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: mocks.rpc,
  from: () => {
    const q = { select: () => q, eq: () => q, not: () => q, is: () => q, order: mocks.load };
    return q;
  },
} }));
vi.mock('@/lib/native', () => ({ onAppReturn: (cb: () => void) => { mocks.returnCallback = cb; return mocks.removed; } }));
vi.mock('react-i18next', () => {
  const t = (key: string) => key;
  const i18n = { language: 'nl' };
  return { useTranslation: () => ({ t, i18n }) };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/ui/address-autocomplete', () => ({ AddressAutocomplete: ({ onChange }: { onChange: (p: unknown) => void }) =>
  <button onClick={() => onChange({ address: 'Gent', lat: 51.05, lng: 3.72 })}>Select address</button> }));
const ride = { id: 'ride-1', start_time: '2026-10-01T10:00:00Z', pickup_address: 'Gent', price_eur: 20, deadline: new Date(Date.now() + 60_000).toISOString() };

beforeEach(() => {
  cleanup(); vi.clearAllMocks();
  mocks.load.mockResolvedValue({ data: [ride], error: null });
  mocks.rpc.mockImplementation((name: string) => name === 'get_my_pending_arrivals' ? mocks.load() : Promise.resolve({ data: { result: 'corrected' }, error: null }));
});

describe('missing arrival requests', () => {
  it('Later does not submit or clear a request and app return asks again', async () => {
    render(<MissingArrivals driverId="driver-1" companyId="company-1" onUpdated={vi.fn()} />);
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'driver.missingArrival.later' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
    expect(mocks.rpc).not.toHaveBeenCalledWith('driver_submit_arrival', expect.anything());
    expect(mocks.rpc).toHaveBeenCalledWith('get_my_pending_arrivals');
    mocks.returnCallback?.();
    await screen.findByRole('dialog');
    expect(mocks.load).toHaveBeenCalledTimes(2);
  });
  it('submits actual arrival input and removes resolved request from the list', async () => {
    const onUpdated = vi.fn();
    render(<MissingArrivals driverId="driver-1" companyId="company-1" onUpdated={onUpdated} />);
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText('driver.missingArrival.time'), { target: { value: '2026-10-01T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Select address' }));
    fireEvent.change(screen.getByLabelText('driver.missingArrival.km'), { target: { value: '12,5' } });
    mocks.load.mockResolvedValue({ data: [], error: null });
    fireEvent.click(screen.getByRole('button', { name: 'driver.missingArrival.submit' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('driver_submit_arrival', {
      _ride_id: 'ride-1', _ts: new Date('2026-10-01T12:00').toISOString(), _lat: 51.05, _lng: 3.72, _afstand_km: 12.5,
    }));
    await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
  it('asks a missing price and only passes it when the driver provides it', async () => {
    let submissions = 0;
    mocks.rpc.mockImplementation((name: string) => name === 'get_my_pending_arrivals' ? mocks.load() : Promise.resolve(submissions++ === 0 ? { data: { error: 'PRICE_MISSING' }, error: null } : { data: { result: 'completed' }, error: null }));
    render(<MissingArrivals driverId="driver-1" companyId="company-1" onUpdated={vi.fn()} />);
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText('driver.missingArrival.time'), { target: { value: '2026-10-01T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Select address' }));
    fireEvent.change(screen.getByLabelText('driver.missingArrival.km'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'driver.missingArrival.submit' }));
    await screen.findByLabelText('driver.newRide.ridePrice');
    fireEvent.change(screen.getByLabelText('driver.newRide.ridePrice'), { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: 'driver.missingArrival.submit' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith('driver_submit_arrival', expect.objectContaining({ _prijs_eur: 25 })));
  });
  it('refreshes requests after DEADLINE_PASSED without completing a trip', async () => {
    const onUpdated = vi.fn();
    mocks.rpc.mockImplementation((name: string) => name === 'get_my_pending_arrivals' ? mocks.load() : Promise.resolve({ data: null, error: { message: 'DEADLINE_PASSED' } }));
    render(<MissingArrivals driverId="driver-1" companyId="company-1" onUpdated={onUpdated} />);
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText('driver.missingArrival.time'), { target: { value: '2026-10-01T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Select address' }));
    fireEvent.change(screen.getByLabelText('driver.missingArrival.km'), { target: { value: '10' } });
    mocks.load.mockResolvedValue({ data: [], error: null });
    fireEvent.click(screen.getByRole('button', { name: 'driver.missingArrival.submit' }));
    await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
  it('reloads from the authoritative RPC when a deadline expires with the dialog open', async () => {
    mocks.load.mockResolvedValueOnce({ data: [{ ...ride, deadline: new Date(Date.now() + 300).toISOString() }], error: null })
      .mockResolvedValue({ data: [], error: null });
    render(<MissingArrivals driverId="driver-1" companyId="company-1" onUpdated={vi.fn()} />);
    await screen.findByRole('dialog');
    await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

});