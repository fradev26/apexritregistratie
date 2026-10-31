import { describe, expect, it } from 'vitest';
import { validateArrival } from '../driverArrival';

describe('driver arrival validation', () => {
  const start = '2026-10-30T10:00:00Z';
  const now = Date.parse('2026-10-31T10:00:00Z');
  const arrival = Date.parse('2026-10-30T11:00:00Z');
  it('requires arrival strictly after departure', () => {
    expect(validateArrival(start, Date.parse(start), 51, 3, 10, now)).toBe('INVALID_TIME');
  });
  it('rejects future arrival', () => {
    expect(validateArrival(start, now + 1, 51, 3, 10, now)).toBe('INVALID_TIME');
  });
  it('allows zero distance but not negative distance', () => {
    expect(validateArrival(start, arrival, 51, 3, 0, now)).toBeNull();
    expect(validateArrival(start, arrival, 51, 3, -1, now)).toBe('INVALID_DISTANCE');
  });
  it('rejects coordinates 0,0', () => {
    expect(validateArrival(start, arrival, 0, 0, 10, now)).toBe('INVALID_LOCATION');
  });
});