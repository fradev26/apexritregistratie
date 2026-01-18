import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useActiveTrip } from '../useActiveTrip';
import { ActiveTrip } from '@/types/driver';

const STORAGE_KEY = 'apex_active_trip';

const mockTrip: ActiveTrip = {
  ritnummer: 'TEST-001',
  startTime: '2024-01-15T10:30:00.000Z',
  startLocation: {
    latitude: 51.0544,
    longitude: 3.7174,
  },
  rideId: 'ride-123',
};

describe('useActiveTrip', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should finish loading with no trip when localStorage is empty', async () => {
    const { result } = renderHook(() => useActiveTrip());
    
    // After useEffect runs, isLoading should be false
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    
    expect(result.current.activeTrip).toBeNull();
  });

  it('should load existing trip from localStorage', async () => {
    // Pre-populate localStorage
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mockTrip));

    const { result } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.activeTrip).toEqual(mockTrip);
  });

  it('should handle corrupted localStorage data gracefully', async () => {
    // Set invalid JSON
    localStorage.setItem(STORAGE_KEY, 'not-valid-json{{{');

    const { result } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.activeTrip).toBeNull();
    // Should have cleared the corrupted data
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('should start a trip correctly', async () => {
    const { result } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.startTrip(mockTrip);
    });

    expect(result.current.activeTrip).toEqual(mockTrip);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')).toEqual(mockTrip);
  });

  it('should end a trip correctly', async () => {
    // Start with an existing trip
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mockTrip));

    const { result } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.activeTrip).toEqual(mockTrip);
    });

    act(() => {
      result.current.endTrip();
    });

    expect(result.current.activeTrip).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('should handle starting a new trip when one is already active', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mockTrip));

    const { result } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.activeTrip).toEqual(mockTrip);
    });

    const newTrip: ActiveTrip = {
      ritnummer: 'TEST-002',
      startTime: '2024-01-15T12:00:00.000Z',
      startLocation: {
        latitude: 50.8503,
        longitude: 4.3517,
      },
    };

    act(() => {
      result.current.startTrip(newTrip);
    });

    expect(result.current.activeTrip).toEqual(newTrip);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')).toEqual(newTrip);
  });

  it('should persist trip data across hook re-renders', async () => {
    const { result, rerender } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.startTrip(mockTrip);
    });

    // Re-render the hook
    rerender();

    expect(result.current.activeTrip).toEqual(mockTrip);
  });

  it('should have stable function references (memoization)', async () => {
    const { result, rerender } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    const startTripRef = result.current.startTrip;
    const endTripRef = result.current.endTrip;

    rerender();

    expect(result.current.startTrip).toBe(startTripRef);
    expect(result.current.endTrip).toBe(endTripRef);
  });

  it('should handle trip with minimal required fields', async () => {
    const minimalTrip: ActiveTrip = {
      ritnummer: 'MIN-001',
      startTime: new Date().toISOString(),
      startLocation: {
        latitude: 0,
        longitude: 0,
      },
    };

    const { result } = renderHook(() => useActiveTrip());
    
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.startTrip(minimalTrip);
    });

    expect(result.current.activeTrip).toEqual(minimalTrip);
  });
});
