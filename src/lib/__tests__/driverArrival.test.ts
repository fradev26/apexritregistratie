import { describe, expect, it } from 'vitest';
import { arrivalDeadlinePassed, formatArrivalDeadline, validateArrival } from '../driverArrival';

describe('driver arrival validation', () => {
  const start = '2026-10-30T10:00:00Z';
  const now = Date.parse('2026-10-31T10:00:00Z');
  const arrival = Date.parse('2026-10-30T11:00:00Z');
  it('expires exactly five days after start, not one millisecond before', () => {
    const deadline = Date.parse(start) + 5 * 24 * 60 * 60 * 1000;
    expect(arrivalDeadlinePassed(start, deadline - 1)).toBe(false);
    expect(arrivalDeadlinePassed(start, deadline)).toBe(true);
    expect(arrivalDeadlinePassed(start, deadline + 1)).toBe(true);
  });
  it('formats the deadline in Belgian time including daylight saving', () => {
    expect(formatArrivalDeadline('2026-10-31T09:58:00Z', 'nl')).toContain('10:58');
    expect(formatArrivalDeadline('2026-07-01T09:58:00Z', 'en')).toContain('11:58');
  });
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