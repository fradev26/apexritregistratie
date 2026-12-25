import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Guards for the public-site consistency audit (Dec 2026): one support line,
// one e-mail address, availability as a target, no unsourced competitor claims.
const root = join(__dirname, '..', '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const pageFiles = readdirSync(join(root, 'pages'))
  .filter(f => f.endsWith('.tsx'))
  .map(f => `pages/${f}`);
const blogFiles = readdirSync(join(root, 'pages', 'blog', 'articles'))
  .filter(f => f.endsWith('.tsx'))
  .map(f => `pages/blog/articles/${f}`);
const publicFiles = [
  ...pageFiles,
  ...blogFiles,
  'components/onboarding/PricingSection.tsx',
  'components/legal/LegalBody.tsx',
  'lib/legalContent.ts',
  'i18n/locales/nl.json',
  'i18n/locales/en.json',
  'i18n/locales/fr.json',
];

describe('public site consistency', () => {
  it('uses only info@apextracker.be as public e-mail address', () => {
    for (const file of publicFiles) {
      expect(read(file), file).not.toMatch(/privacy@apextracker\.be|support@apextracker\.be|support@frades\.be/);
    }
    for (const file of [...pageFiles, 'lib/legalContent.ts']) {
      expect(read(file), file).not.toMatch(/taxi@frades\.be/);
    }
  });

  it('presents availability as a target, never as a guarantee with service credits', () => {
    for (const file of publicFiles) {
      const src = read(file);
      expect(src, file).not.toMatch(/uptime[ -]garantie|uptime guarantee|garanderen?\s+(een\s+)?(maandelijkse\s+)?(hoge\s+)?(99|beschikbaarheid)|guarantees? (high )?availability|garantie de disponibilit/i);
      expect(src, file).not.toMatch(/recht op\s+service ?credits|servicekrediet (claimen|bij)|ontvangt u servicekrediet|with service credit|avec crédit de service/i);
    }
  });

  it('contains no unsourced competitor price claims', () => {
    for (const file of publicFiles) {
      const src = read(file);
      expect(src, file).not.toMatch(/70% goedkoper|Andere systemen|€\s?40\+? per chauffeur|×\s?€40|Bespaar tot €90/);
    }
  });

  it('makes no promises the registration contradicts', () => {
    for (const lang of ['nl', 'en', 'fr']) {
      const locale = JSON.parse(read(`i18n/locales/${lang}.json`));
      expect(locale.registration.nextStepNote, lang).not.toMatch(/betaalt u niets|pay nothing|ne payez rien/i);
    }
    for (const file of publicFiles) {
      expect(read(file), file).not.toMatch(/#1 [Tt]axi|[Ee]nige (oplossing|software)|Setup in 5 minuten|koppeling in 5 minuten|100% [Cc]ompliant/i);
    }
  });

  it('shows the registered address in Sint-Eloois-Winkel', () => {
    for (const file of publicFiles) expect(read(file), file).not.toMatch(/Frades BV[^"]{0,6}(uit )?(Gent|Ghent|Gand)\b/);
    expect(read('config/company.ts')).toContain("addressLocality: 'Sint-Eloois-Winkel'");
    // Ledegem hoort bij kanton Izegem: rechtbanken West-Vlaanderen, afdeling Kortrijk.
    const legal = read('lib/legalContent.ts');
    expect(legal).toContain('arrondissement West-Vlaanderen, afdeling Kortrijk');
    expect(legal).not.toMatch(/arrondissement (Gent|de Gand)|Ghent judicial/);
  });

  it('does not link to the sister brands', () => {
    for (const file of publicFiles) expect(read(file), file).not.toMatch(/apexdetailing\.be|apexcollectioncare\.be/i);
  });

  it('has no draft banner on the legal pages', () => {
    expect(read('components/legal/LegalBody.tsx')).not.toMatch(/LEGAL_DRAFT_LABEL/);
    expect(read('lib/legalContent.ts')).not.toMatch(/nog juridisch nagekeken/);
  });

  it('explains when a cancellation takes effect, also for yearly billing', () => {
    const terms = read('lib/legalContent.ts');
    expect(terms).toMatch(/bij jaarlijkse betaling het einde van het betaalde jaar/);
    for (const lang of ['nl', 'en', 'fr']) {
      const locale = JSON.parse(read(`i18n/locales/${lang}.json`));
      expect(locale.pricing.yearlyCancellationNote, lang).toBeTruthy();
    }
  });

  it('never quotes the €39,95 tier as a general starting price for annual billing', () => {
    for (const file of publicFiles) {
      expect(read(file), file).not.toMatch(/39[,.]95[^"]{0,40}(bij jaarlijkse betaling|with annual billing|avec facturation annuelle)/);
    }
  });
});
