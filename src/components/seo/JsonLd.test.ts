import { expect, it } from 'vitest';
import { softwareOffers } from './JsonLd';
import { TIER_LIST } from '@/config/pricing';
import { COMPANY } from '@/config/company';

it('derives the structured-data price range from the central pricing config', () => {
  const prices = TIER_LIST.map(t => t.monthly);
  expect(softwareOffers()).toEqual({
    '@type': 'AggregateOffer', lowPrice: Math.min(...prices).toFixed(2), highPrice: Math.max(...prices).toFixed(2),
    priceCurrency: 'EUR', offerCount: TIER_LIST.length,
  });
});

it('uses the public company details shown on the website', () => {
  expect(COMPANY).toMatchObject({ legalName: 'Frades BV', vatId: 'BE1022876282', telephone: '+32495816007', addressLocality: 'Sint-Eloois-Winkel', addressCountry: 'BE' });
});
