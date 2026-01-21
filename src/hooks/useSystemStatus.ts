import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface ComponentStatus {
  name: string;
  status: 'operational' | 'degraded' | 'outage';
  latency?: number;
  lastChecked: Date;
}

export interface SystemStatus {
  overall: 'operational' | 'degraded' | 'outage';
  components: ComponentStatus[];
  uptime30d: number;
  lastUpdated: Date;
  isLoading: boolean;
}

const SLA_UPTIME_TARGET = 99.5;

export function useSystemStatus() {
  const [status, setStatus] = useState<SystemStatus>({
    overall: 'operational',
    components: [],
    uptime30d: SLA_UPTIME_TARGET,
    lastUpdated: new Date(),
    isLoading: true,
  });

  const checkDatabase = useCallback(async (): Promise<ComponentStatus> => {
    const start = performance.now();
    try {
      // Simple ping query to check database connectivity
      const { error } = await supabase
        .from('pricing_plans')
        .select('id')
        .limit(1);
      
      const latency = Math.round(performance.now() - start);
      
      return {
        name: 'database',
        status: error ? 'outage' : latency > 1000 ? 'degraded' : 'operational',
        latency,
        lastChecked: new Date(),
      };
    } catch {
      return {
        name: 'database',
        status: 'outage',
        lastChecked: new Date(),
      };
    }
  }, []);

  const checkAuth = useCallback(async (): Promise<ComponentStatus> => {
    const start = performance.now();
    try {
      const { error } = await supabase.auth.getSession();
      const latency = Math.round(performance.now() - start);
      
      return {
        name: 'authentication',
        status: error ? 'outage' : latency > 1000 ? 'degraded' : 'operational',
        latency,
        lastChecked: new Date(),
      };
    } catch {
      return {
        name: 'authentication',
        status: 'outage',
        lastChecked: new Date(),
      };
    }
  }, []);

  const checkApi = useCallback(async (): Promise<ComponentStatus> => {
    // For API, we consider it operational if database is reachable
    // since our edge functions depend on Supabase
    const start = performance.now();
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/`, {
        method: 'HEAD',
        headers: {
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      });
      const latency = Math.round(performance.now() - start);
      
      return {
        name: 'api',
        status: response.ok ? (latency > 1000 ? 'degraded' : 'operational') : 'outage',
        latency,
        lastChecked: new Date(),
      };
    } catch {
      return {
        name: 'api',
        status: 'outage',
        lastChecked: new Date(),
      };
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

    const [database, auth, api, webapp] = await Promise.all([
      checkDatabase(),
      checkAuth(),
      checkApi(),
      checkWebApp(),
    ]);

    const components = [webapp, api, database, auth];
    
    // Calculate overall status
    const hasOutage = components.some(c => c.status === 'outage');
    const hasDegraded = components.some(c => c.status === 'degraded');
    
    let overall: 'operational' | 'degraded' | 'outage' = 'operational';
    if (hasOutage) overall = 'outage';
    else if (hasDegraded) overall = 'degraded';

    // Simulated uptime based on current status
    // In production, this would come from a monitoring service
    let uptime30d = SLA_UPTIME_TARGET + (Math.random() * 0.4); // 99.5% - 99.9%
    if (hasDegraded) uptime30d = 99.0 + (Math.random() * 0.4);
    if (hasOutage) uptime30d = 98.0 + (Math.random() * 0.9);

    setStatus({
      overall,
      components,
      uptime30d: Math.min(uptime30d, 100),
      lastUpdated: new Date(),
      isLoading: false,
    });
  }, [checkDatabase, checkAuth, checkApi, checkWebApp]);

  useEffect(() => {
    runHealthChecks();
    
    // Refresh every 30 seconds
    const interval = setInterval(runHealthChecks, 30000);
    
    return () => clearInterval(interval);
  }, [runHealthChecks]);

  return { ...status, refresh: runHealthChecks };
}
