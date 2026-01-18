import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGeolocation } from '../useGeolocation';

describe('useGeolocation', () => {
  const mockPosition = {
    coords: {
      latitude: 51.0544,
      longitude: 3.7174,
      accuracy: 10,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: Date.now(),
  };

  let mockGeolocation: {
    getCurrentPosition: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockGeolocation = {
      getCurrentPosition: vi.fn(),
    };

    Object.defineProperty(navigator, 'geolocation', {
      writable: true,
      configurable: true,
      value: mockGeolocation,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should start with isLoading false and no error', () => {
    const { result } = renderHook(() => useGeolocation());
    
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(typeof result.current.getCurrentPosition).toBe('function');
  });

  it('should successfully get current position', async () => {
    mockGeolocation.getCurrentPosition.mockImplementation((success) => {
      success(mockPosition);
    });

    const { result } = renderHook(() => useGeolocation());
    
    let position: { latitude: number; longitude: number } | undefined;
    
    await act(async () => {
      position = await result.current.getCurrentPosition();
    });

    expect(position).toEqual({
      latitude: 51.0544,
      longitude: 3.7174,
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should set isLoading to true while fetching position', async () => {
    let resolvePosition: (pos: typeof mockPosition) => void;
    
    mockGeolocation.getCurrentPosition.mockImplementation((success) => {
      new Promise<void>((resolve) => {
        resolvePosition = () => {
          success(mockPosition);
          resolve();
        };
      });
    });

    const { result } = renderHook(() => useGeolocation());
    
    let positionPromise: Promise<{ latitude: number; longitude: number }>;
    
    act(() => {
      positionPromise = result.current.getCurrentPosition();
    });

    // Should be loading
    expect(result.current.isLoading).toBe(true);

    // Resolve the position
    await act(async () => {
      resolvePosition!(mockPosition);
      await positionPromise;
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('should handle PERMISSION_DENIED error', async () => {
    const permissionDeniedError = {
      code: 1,
      message: 'User denied Geolocation',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    };

    mockGeolocation.getCurrentPosition.mockImplementation((_, error) => {
      error(permissionDeniedError);
    });

    const { result } = renderHook(() => useGeolocation());
    
    await act(async () => {
      try {
        await result.current.getCurrentPosition();
      } catch (e) {
        // Expected to throw
      }
    });

    expect(result.current.error).toEqual({
      message: 'Toegang tot locatie geweigerd',
      code: 1,
    });
    expect(result.current.isLoading).toBe(false);
  });

  it('should handle POSITION_UNAVAILABLE error', async () => {
    const positionUnavailableError = {
      code: 2,
      message: 'Position unavailable',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    };

    mockGeolocation.getCurrentPosition.mockImplementation((_, error) => {
      error(positionUnavailableError);
    });

    const { result } = renderHook(() => useGeolocation());
    
    await act(async () => {
      try {
        await result.current.getCurrentPosition();
      } catch (e) {
        // Expected to throw
      }
    });

    expect(result.current.error).toEqual({
      message: 'Locatie niet beschikbaar',
      code: 2,
    });
  });

  it('should handle TIMEOUT error', async () => {
    const timeoutError = {
      code: 3,
      message: 'Timeout',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    };

    mockGeolocation.getCurrentPosition.mockImplementation((_, error) => {
      error(timeoutError);
    });

    const { result } = renderHook(() => useGeolocation());
    
    await act(async () => {
      try {
        await result.current.getCurrentPosition();
      } catch (e) {
        // Expected to throw
      }
    });

    expect(result.current.error).toEqual({
      message: 'Locatie ophalen duurde te lang',
      code: 3,
    });
  });

  it('should handle unknown error code', async () => {
    const unknownError = {
      code: 99,
      message: 'Unknown error',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    };

    mockGeolocation.getCurrentPosition.mockImplementation((_, error) => {
      error(unknownError);
    });

    const { result } = renderHook(() => useGeolocation());
    
    await act(async () => {
      try {
        await result.current.getCurrentPosition();
      } catch (e) {
        // Expected to throw
      }
    });

    expect(result.current.error).toEqual({
      message: 'Onbekende locatiefout',
      code: 99,
    });
  });

  it('should handle missing geolocation API', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      writable: true,
      configurable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useGeolocation());
    
    await act(async () => {
      try {
        await result.current.getCurrentPosition();
      } catch (e) {
        // Expected to throw
      }
    });

    expect(result.current.error).toEqual({
      message: 'Geolocatie niet ondersteund',
    });
    expect(result.current.isLoading).toBe(false);
  });

  it('should clear previous error on new successful request', async () => {
    // First call fails
    mockGeolocation.getCurrentPosition.mockImplementationOnce((_, error) => {
      error({ code: 1, message: 'Denied' });
    });

    const { result } = renderHook(() => useGeolocation());
    
    await act(async () => {
      try {
        await result.current.getCurrentPosition();
      } catch (e) {
        // Expected
      }
    });

    expect(result.current.error).not.toBeNull();

    // Second call succeeds
    mockGeolocation.getCurrentPosition.mockImplementationOnce((success) => {
      success(mockPosition);
    });

    await act(async () => {
      await result.current.getCurrentPosition();
    });

    expect(result.current.error).toBeNull();
  });

  it('should have stable getCurrentPosition function reference', () => {
    const { result, rerender } = renderHook(() => useGeolocation());
    
    const firstRef = result.current.getCurrentPosition;
    
    rerender();
    
    expect(result.current.getCurrentPosition).toBe(firstRef);
  });

  it('should call geolocation with correct options', async () => {
    mockGeolocation.getCurrentPosition.mockImplementation((success) => {
      success(mockPosition);
    });

    const { result } = renderHook(() => useGeolocation());
    
    await act(async () => {
      await result.current.getCurrentPosition();
    });

    expect(mockGeolocation.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  });
});
