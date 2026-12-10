import { describe, expect, it } from 'vitest';
import { termsDoc, type LegalLang } from '../legalContent';
import { startupPricing } from '@/data/taxiStartup';

const startupSection = (lang: LegalLang) => termsDoc[lang].sections.find(section => section.h.startsWith('12.'));
const sectionText = (lang: LegalLang) => JSON.stringify(startupSection(lang)?.blocks ?? []);

describe('terms: start-up assistance (article 12)', () => {
  it.each(['nl', 'en', 'fr'] as LegalLang[])('%s has article 12 as the last section', lang => {
    const sections = termsDoc[lang].sections;
    expect(startupSection(lang)).toBeDefined();
    expect(sections[sections.length - 1]).toBe(startupSection(lang));
  });

  it.each(['nl', 'en', 'fr'] as LegalLang[])('%s uses the payment split from the startup pricing config', lang => {
    expect(sectionText(lang)).toContain(`${startupPricing.startPaymentPercent}%`);
    expect(sectionText(lang)).toContain(`${startupPricing.readyPaymentPercent}%`);
  });

  it('nl states that the assignment is independent of the subscription and needs no signed quote', () => {
    const text = sectionText('nl');
    expect(text).toContain('los van het abonnement');
    expect(text).toContain('Een ondertekende offerte is daarvoor niet nodig');
    expect(text).toContain('geen garantie');
  });
});
