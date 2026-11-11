import { describe, expect, it } from 'vitest';
import { startupPackages, startupPricing } from './taxiStartup';

describe('owner-defined startup assistance prices', () => {
  it('permit dossier costs 495 euros excluding VAT', () => {
    expect(startupPackages.find(pack => pack.name === 'Vergunningsdossier')?.price).toBe(495);
  });
  it('starter package costs 595 euros excluding VAT', () => {
    expect(startupPackages.find(pack => pack.name === 'Starterspakket')?.price).toBe(595);
  });
  it('includes one manager and one vehicle', () => {
    expect([startupPricing.includedManagers, startupPricing.includedVehicles]).toEqual([1, 1]);
  });
  it('additional vehicle costs 75 euros', () => {
    expect(startupPricing.extraVehicle).toBe(75);
  });
  it('additional manager costs 50 euros', () => {
    expect(startupPricing.extraManager).toBe(50);
  });
  it('payment is half at start and half when ready', () => {
    expect([startupPricing.startPaymentPercent, startupPricing.readyPaymentPercent]).toEqual([50, 50]);
  });
});