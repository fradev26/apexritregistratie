import { useState, useEffect, useCallback } from 'react';
import { classifyHealth, databaseLatency, overallHealth, type HealthState } from '@/lib/healthStatus';

export interface ComponentStatus {
  name: string;
  status: HealthState;
  latency?: number;
  lastChecked: Date;
}

export interface SystemStatus {
  overall: HealthState;
  components: ComponentStatus[];
  uptime30d: number | null;
  lastUpdated: Date;
  isLoading: boolean;
}



export function useSystemStatus() {
  const [status, setStatus] = useState<SystemStatus>({
    overall: 'unknown',
    components: [],
    uptime30d: null,
    lastUpdated: new Date(),
    isLoading: true,
  });

  const checkApi = useCallback(async (): Promise<{ api: ComponentStatus; database: ComponentStatus }> => {
    const start = performance.now();
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/health`, {
        method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(10000),
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      });
      const payload = await response.json().catch(() => null);
      const latency = Math.round(performance.now() - start);
      const dbMs = databaseLatency(payload);
      const lastChecked = new Date();
      return {
        api: { name: 'api', status: classifyHealth(response.status, payload, latency), latency, lastChecked },
        database: { name: 'database', status: response.status >= 500 && response.status <= 599 ? 'outage' : dbMs === undefined ? 'unknown' : classifyHealth(response.status, payload, dbMs, 1000), latency: dbMs, lastChecked },
      };
    } catch {
      const lastChecked = new Date();
      return { api: { name: 'api', status: 'outage', lastChecked }, database: { name: 'database', status: 'outage', lastChecked } };
    }
  }, []);

  const checkWebApp = useCallback(async (): Promise<ComponentStatus> => {
    // Web app is operational if this code is running
    return {
      name: 'webapp',
      status: 'operational',
      latency: 0,
      lastChecked: new Date(),
    };
  }, []);

  const runHealthChecks = useCallback(async () => {
    setStatus(prev => ({ ...prev, isLoading: true }));

    const [{ api, database }, webapp] = await Promise.all([checkApi(), checkWebApp()]);
    const components = [webapp, api, database];
    const overall = overallHealth(components.map(component => component.status));

    setStatus({
      overall,
      components,
      uptime30d: null,
      lastUpdated: new Date(),
      isLoading: false,
    });
  }, [checkApi, checkWebApp]);

  useEffect(() => {
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    const initialize = async () => {
      // Discard the first probe: cold-start latency never becomes a visible result.
      await checkApi();
      if (cancelled) return;
      await runHealthChecks();
      if (!cancelled) interval = setInterval(runHealthChecks, 30000);
    };
    void initialize();
    return () => { cancelled = true; if (interval !== undefined) clearInterval(interval); };
  }, [checkApi, runHealthChecks]);

  return { ...status, refresh: runHealthChecks };
}
