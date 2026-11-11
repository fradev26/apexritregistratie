export type HealthState = 'operational' | 'degraded' | 'outage' | 'unknown';

export function classifyHealth(httpStatus: number, payload: unknown, latency: number, threshold = 3000): HealthState {
  if (httpStatus >= 500 && httpStatus <= 599) return 'outage';
  if (httpStatus === 200 && typeof payload === 'object' && payload !== null && 'status' in payload && payload.status === 'ok') {
    return latency >= threshold ? 'degraded' : 'operational';
  }
  return 'unknown';
}

export function databaseLatency(payload: unknown): number | undefined {
  if (typeof payload !== 'object' || payload === null || !('db_ms' in payload)) return undefined;
  return typeof payload.db_ms === 'number' && Number.isFinite(payload.db_ms) && payload.db_ms >= 0 ? payload.db_ms : undefined;
}

export function overallHealth(states: HealthState[]): HealthState {
  if (states.includes('outage')) return 'outage';
  if (states.includes('degraded')) return 'degraded';
  if (states.includes('unknown')) return 'unknown';
  return 'operational';
}

export function isHealthProbe(url: string, baseUrl: string): boolean {
  return url.split('?')[0] === `${baseUrl}/functions/v1/health`;
}