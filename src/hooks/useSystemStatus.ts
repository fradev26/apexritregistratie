import { useState, useEffect, useCallback } from 'react';
import { classifyHealth, type HealthState } from '@/lib/healthStatus';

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

  const checkApi = useCallback(async (): Promise<ComponentStatus> => {
    const start = performance.now();
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/health`, {
        method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(10000),
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      });
      const payload = await response.json().catch(() => null);
      const latency = Math.round(performance.now() - start);
      return { name: 'api', status: classifyHealth(response.status, payload, latency), latency, lastChecked: new Date() };
    } catch {
      return { name: 'api', status: 'unknown', lastChecked: new Date() };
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

    const [api, webapp] = await Promise.all([checkApi(), checkWebApp()]);
    // The health response includes a real database read; no separate uncredentialed probes.
    const database: ComponentStatus = { ...api, name: 'database' };
    const components = [webapp, api, database];
    const overall: HealthState = components.some(c => c.status === 'outage') ? 'outage'
      : components.some(c => c.status === 'unknown') ? 'unknown'
      : components.some(c => c.status === 'degraded') ? 'degraded' : 'operational';

    setStatus({
      overall,
      components,
      uptime30d: null,
      lastUpdated: new Date(),
      isLoading: false,
    });
  }, [checkApi, checkWebApp]);

  useEffect(() => {
    runHealthChecks();
    
    // Refresh every 30 seconds
    const interval = setInterval(runHealthChecks, 30000);
    
    return () => clearInterval(interval);
  }, [runHealthChecks]);

  return { ...status, refresh: runHealthChecks };
}
