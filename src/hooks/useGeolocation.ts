import { useState, useCallback } from 'react';

interface GeolocationResult {
  latitude: number;
  longitude: number;
}

interface GeolocationError {
  message: string;
  code?: number;
}

export function useGeolocation() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<GeolocationError | null>(null);

  const getCurrentPosition = useCallback((options?: PositionOptions): Promise<GeolocationResult> => {
    return new Promise((resolve, reject) => {
      setIsLoading(true);
      setError(null);

      if (!navigator.geolocation) {
        const err = { message: 'Geolocatie niet ondersteund' };
        setError(err);
        setIsLoading(false);
        reject(err);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          setIsLoading(false);
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (err) => {
          const error = {
            message: getGeolocationErrorMessage(err.code),
            code: err.code,
          };
          setError(error);
          setIsLoading(false);
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
          ...options,
        }
      );
    });
  }, []);

  /**
   * Positie op het moment van een ritactie: eerst nauwkeurig (15 s), daarna een
   * recente of minder nauwkeurige fix (tot 2 min oud). Verwerpt pas als beide falen.
   */
  const getFreshPosition = useCallback(async (): Promise<GeolocationResult> => {
    try {
      return await getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    } catch (first) {
      if ((first as GeolocationError)?.code === 1) throw first; // toestemming geweigerd: opnieuw proberen helpt niet
      return await getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 });
    }
  }, [getCurrentPosition]);

  return { getCurrentPosition, getFreshPosition, isLoading, error };
}

function getGeolocationErrorMessage(code: number): string {
  switch (code) {
    case 1:
      return 'Toegang tot locatie geweigerd';
    case 2:
      return 'Locatie niet beschikbaar';
    case 3:
      return 'Locatie ophalen duurde te lang';
    default:
      return 'Onbekende locatiefout';
  }
}
