import { describe, it, expect } from 'vitest';
import { maskPassNumber } from '../maskPass';

describe('maskPassNumber', () => {
  it('toont enkel de laatste 3 tekens', () => expect(maskPassNumber('BP123456')).toBe('•••••456'));
  it('kort nummer volledig gemaskeerd', () => expect(maskPassNumber('AB1')).toBe('•••'));
  it('leeg blijft leeg', () => { expect(maskPassNumber(null)).toBe(''); expect(maskPassNumber('  ')).toBe(''); });
});
