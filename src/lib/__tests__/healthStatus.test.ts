import { describe, expect, it } from 'vitest';
import { classifyHealth, isHealthProbe } from '../healthStatus';

describe('public status checks', () => {
  it.each([401, 403])('%i means an inconclusive check, never an outage', status => {
    expect(classifyHealth(status, null, 100)).toBe('unknown');
  });
  it('only a successful actual probe is operational', () => {
    expect(classifyHealth(200, { status: 'ok' }, 100)).toBe('operational');
    expect(classifyHealth(200, { status: 'unavailable' }, 100)).toBe('outage');
  });
  it('a reported database failure is an outage', () => {
    expect(classifyHealth(503, { status: 'unavailable' }, 100)).toBe('outage');
  });
  it('only the exact health path bypasses client error logging', () => {
    expect(isHealthProbe('https://example.test/functions/v1/health', 'https://example.test')).toBe(true);
    expect(isHealthProbe('https://example.test/functions/v1/health?x=1', 'https://example.test')).toBe(true);
    expect(isHealthProbe('https://example.test/functions/v1/health-other', 'https://example.test')).toBe(false);
    expect(isHealthProbe('https://example.test/rest/v1/companies', 'https://example.test')).toBe(false);
  });
});