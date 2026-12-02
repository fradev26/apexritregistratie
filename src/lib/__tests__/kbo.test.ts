import { describe, it, expect } from 'vitest';
import { isValidKbo } from '@/lib/signupPlan';

describe('isValidKbo', () => {
  it('accepts real enterprise numbers in the forms customers type', () => {
    expect(isValidKbo('1022876282')).toBe(true); // Frades BV
    expect(isValidKbo('BE 1022.876.282')).toBe(true);
    expect(isValidKbo('0987654493')).toBe(true);
  });
  it('rejects a one-digit typo and wrong lengths', () => {
    expect(isValidKbo('1022876283')).toBe(false);
    expect(isValidKbo('1022876228')).toBe(false);
    expect(isValidKbo('102287628')).toBe(false);
  });
});
