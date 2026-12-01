import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { TIER_LIST } from '@/config/pricing';

const pagesDir = join(__dirname, '..');
const pages = readdirSync(pagesDir).filter(f => f.endsWith('.tsx'));
const allowed = new Set(TIER_LIST.map(t => t.monthly.toFixed(2).replace('.', ',')));

describe('public pricing copy', () => {
  it('only mentions per-vehicle prices that exist in the central pricing config', () => {
    for (const file of pages) {
      const src = readFileSync(join(pagesDir, file), 'utf8');
      for (const line of src.split('\n').filter(l => /voertuig/i.test(l) && /maand/i.test(l))) {
        for (const m of line.matchAll(/€\s?(\d+,\d{2})/g)) {
          expect(allowed.has(m[1]), `${file}: €${m[1]} is geen geldige prijs`).toBe(true);
        }
      }
    }
  });
  it('never shows the retired test price or the old phone number', () => {
    for (const file of pages) {
      const src = readFileSync(join(pagesDir, file), 'utf8');
      expect(src, file).not.toMatch(/14[,.]99/);
      expect(src, file).not.toMatch(/468\s?35\s?(06\s?40|50\s?64)|46835(0640|5064)/);
    }
  });
});
