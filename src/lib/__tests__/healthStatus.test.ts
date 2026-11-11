import { describe, expect, it } from 'vitest';
import { classifyHealth, databaseLatency, overallHealth, isHealthProbe } from '../healthStatus';

describe('public status checks', () => {
  it.each([401, 403])('%i means an inconclusive check, never an outage', status => {
    expect(classifyHealth(status, null, 100)).toBe('unknown');
  });
  it('only a successful actual probe is operational', () => {
    expect(classifyHealth(200, { status: 'ok' }, 100)).toBe('operational');
    expect(classifyHealth(200, { status: 'unavailable' }, 100)).toBe('unknown');
  });
  it('a reported database failure is an outage', () => {
    expect(classifyHealth(503, { status: 'unavailable' }, 100)).toBe('outage');
  });
  it('API is operational below 3000 ms, including 1700 ms, and degraded from 3000 ms', () => {
    expect(classifyHealth(200, { status: 'ok' }, 1700)).toBe('operational');
    expect(classifyHealth(200, { status: 'ok' }, 2999)).toBe('operational');
    expect(classifyHealth(200, { status: 'ok' }, 3000)).toBe('degraded');
  });
  it('database degrades from 1000 ms, not from browser round-trip latency', () => {
    const payload = { status: 'ok', db_ms: 999 };
    expect(databaseLatency(payload)).toBe(999);
    expect(classifyHealth(200, payload, 999, 1000)).toBe('operational');
    expect(classifyHealth(200, payload, 1000, 1000)).toBe('degraded');
  });
  it.each([400, 401, 403, 404, 429])('HTTP %i is not a service outage', status => {
    expect(classifyHealth(status, {}, 1700)).toBe('unknown');
  });
  it('degraded banner requires at least one degraded component', () => {
    expect(overallHealth(['operational', 'operational'])).toBe('operational');
    expect(overallHealth(['operational', 'unknown'])).toBe('unknown');
    expect(overallHealth(['operational', 'degraded'])).toBe('degraded');
    expect(overallHealth(['outage', 'degraded'])).toBe('outage');
  });
  it('only the exact health path bypasses client error logging', () => {
    expect(isHealthProbe('https://example.test/functions/v1/health', 'https://example.test')).toBe(true);
    expect(isHealthProbe('https://example.test/functions/v1/health?x=1', 'https://example.test')).toBe(true);
    expect(isHealthProbe('https://example.test/functions/v1/health-other', 'https://example.test')).toBe(false);
    expect(isHealthProbe('https://example.test/rest/v1/companies', 'https://example.test')).toBe(false);
  });
});