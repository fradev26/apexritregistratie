import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useElapsedTime } from '../useElapsedTime';

describe('useElapsedTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should return "00:00" when startTime is null', () => {
    const { result } = renderHook(() => useElapsedTime(null));
    expect(result.current).toBe('00:00');
  });

  it('should calculate elapsed time correctly', () => {
    // Set a fixed "now" time
    const now = new Date('2024-01-15T10:30:00.000Z');
    vi.setSystemTime(now);

    // Start time is 5 minutes ago
    const startTime = new Date('2024-01-15T10:25:00.000Z').toISOString();
    
    const { result } = renderHook(() => useElapsedTime(startTime));
    
    expect(result.current).toBe('05:00');
  });

  it('should format hours correctly when elapsed time > 1 hour', () => {
    const now = new Date('2024-01-15T12:30:00.000Z');
    vi.setSystemTime(now);

    // Start time is 1 hour and 30 minutes ago
    const startTime = new Date('2024-01-15T11:00:00.000Z').toISOString();
    
    const { result } = renderHook(() => useElapsedTime(startTime));
    
    expect(result.current).toBe('1:30:00');
  });

  it('should update every second', () => {
    const now = new Date('2024-01-15T10:30:00.000Z');
    vi.setSystemTime(now);

    const startTime = new Date('2024-01-15T10:29:00.000Z').toISOString();
    
    const { result } = renderHook(() => useElapsedTime(startTime));
    
    expect(result.current).toBe('01:00');

    // Advance time by 5 seconds
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(result.current).toBe('01:05');
  });

  it('should handle edge case of 0 seconds elapsed', () => {
    const now = new Date('2024-01-15T10:30:00.000Z');
    vi.setSystemTime(now);

    const startTime = now.toISOString();
    
    const { result } = renderHook(() => useElapsedTime(startTime));
    
    expect(result.current).toBe('00:00');
  });

  it('should pad minutes and seconds with zeros', () => {
    const now = new Date('2024-01-15T10:30:05.000Z');
    vi.setSystemTime(now);

    // 5 seconds ago
    const startTime = new Date('2024-01-15T10:30:00.000Z').toISOString();
    
    const { result } = renderHook(() => useElapsedTime(startTime));
    
    expect(result.current).toBe('00:05');
  });

  it('should handle multi-hour durations correctly', () => {
    const now = new Date('2024-01-15T15:45:30.000Z');
    vi.setSystemTime(now);

    // 5 hours, 23 minutes, 15 seconds ago
    const startTime = new Date('2024-01-15T10:22:15.000Z').toISOString();
    
    const { result } = renderHook(() => useElapsedTime(startTime));
    
    expect(result.current).toBe('5:23:15');
  });

  it('should reset elapsed time when startTime changes to null', () => {
    const now = new Date('2024-01-15T10:30:00.000Z');
    vi.setSystemTime(now);

    const startTime = new Date('2024-01-15T10:25:00.000Z').toISOString();
    
    const { result, rerender } = renderHook(
      ({ time }) => useElapsedTime(time),
      { initialProps: { time: startTime } }
    );
    
    expect(result.current).toBe('05:00');

    // Change to null
    rerender({ time: null });
    
    expect(result.current).toBe('00:00');
  });

  it('should handle startTime change to a new value', () => {
    const now = new Date('2024-01-15T10:30:00.000Z');
    vi.setSystemTime(now);

    const startTime1 = new Date('2024-01-15T10:25:00.000Z').toISOString();
    const startTime2 = new Date('2024-01-15T10:28:00.000Z').toISOString();
    
    const { result, rerender } = renderHook(
      ({ time }) => useElapsedTime(time),
      { initialProps: { time: startTime1 } }
    );
    
    expect(result.current).toBe('05:00');

    // Change start time
    rerender({ time: startTime2 });
    
    expect(result.current).toBe('02:00');
  });

  it('should cleanup interval on unmount', () => {
    const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
    
    const now = new Date('2024-01-15T10:30:00.000Z');
    vi.setSystemTime(now);

    const startTime = new Date('2024-01-15T10:25:00.000Z').toISOString();
    
    const { unmount } = renderHook(() => useElapsedTime(startTime));
    
    unmount();

    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('should handle very long durations (24+ hours)', () => {
    const now = new Date('2024-01-16T10:30:00.000Z');
    vi.setSystemTime(now);

    // 26 hours ago
    const startTime = new Date('2024-01-15T08:30:00.000Z').toISOString();
    
    const { result } = renderHook(() => useElapsedTime(startTime));
    
    expect(result.current).toBe('26:00:00');
  });
});
