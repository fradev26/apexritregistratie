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

  const getCurrentPosition = useCallback((): Promise<GeolocationResult> => {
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
        }
      );
    });
  }, []);

  return { getCurrentPosition, isLoading, error };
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
