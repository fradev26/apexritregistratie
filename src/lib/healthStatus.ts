export type HealthState = 'operational' | 'degraded' | 'outage' | 'unknown';

export function classifyHealth(httpStatus: number, payload: unknown, latency: number): HealthState {
  if (httpStatus === 401 || httpStatus === 403) return 'unknown';
  if (httpStatus === 200 && typeof payload === 'object' && payload !== null && 'status' in payload && payload.status === 'ok') {
    return latency > 1000 ? 'degraded' : 'operational';
  }
  return 'outage';
}

export function isHealthProbe(url: string, baseUrl: string): boolean {
  return url.split('?')[0] === `${baseUrl}/functions/v1/health`;
}