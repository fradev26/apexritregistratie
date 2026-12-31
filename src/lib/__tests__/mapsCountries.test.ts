import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAPS_COUNTRIES, MAPS_COUNTRY_PARAM } from '../../../supabase/functions/_shared/mapsCountries';

const EU = 'at be bg cy cz de dk ee es fi fr gr hr hu ie it lt lu lv mt nl pl pt ro se si sk'.split(' ');

describe('landen voor adreszoeken', () => {
  it('bevat alle EU-landen, Zwitserland, het VK en Noorwegen', () => {
    expect(MAPS_COUNTRIES).toEqual(expect.arrayContaining([...EU, 'ch', 'gb', 'no']));
  });

  it('bevat enkel unieke codes van twee kleine letters', () => {
    expect(new Set(MAPS_COUNTRIES).size).toBe(MAPS_COUNTRIES.length);
    expect(MAPS_COUNTRY_PARAM).toMatch(/^[a-z]{2}(,[a-z]{2})*$/);
  });

  it.each(['maps-proxy', 'public-maps-proxy'])('%s gebruikt de gedeelde lijst', (fn) => {
    const source = readFileSync(`supabase/functions/${fn}/index.ts`, 'utf8');
    expect(source).toContain('searchParams.set("country", MAPS_COUNTRY_PARAM)');
  });
});
