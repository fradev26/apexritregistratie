import { useState, useEffect, useCallback } from 'react';
import { DriverConfig } from '@/types/driver';

const STORAGE_KEY = 'apex_driver_config';

export function useDriverConfig() {
  const [config, setConfig] = useState<DriverConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setConfig(JSON.parse(stored));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  const saveConfig = useCallback((newConfig: DriverConfig) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    setConfig(newConfig);
  }, []);

  const clearConfig = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setConfig(null);
  }, []);

  return { config, isLoading, saveConfig, clearConfig };
}
