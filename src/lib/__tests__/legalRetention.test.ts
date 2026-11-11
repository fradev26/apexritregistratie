import { describe, expect, it } from 'vitest';
import { dpaDoc, privacyDoc } from '../legalContent';

describe('owner-defined retention periods', () => {
  for (const [name, docs] of [['privacy', privacyDoc], ['DPA', dpaDoc]] as const) {
    const table = docs.nl.sections.find(section => section.h === '5. Bewaartermijnen' || section.h === '6. Bewaartermijnen')?.blocks.find(block => block.kind === 'table');
    const rows = table?.kind === 'table' ? table.rows : [];
    it(`${name}: trip records seven years, GPS and addresses one year`, () => {
      expect(rows.find(row => row[0] === 'Rit- en Chiron-registratiegegevens')?.[1]).toBe('7 jaar; daarna automatisch en veilig verwijderd (GPS-coördinaten en adressen: 1 jaar)');
    });
    it(`${name}: account deletion thirty days after termination with seven-year statutory exception`, () => {
      expect(rows.find(row => row[0] === 'Accountgegevens')?.[1]).toBe('Tot 30 dagen na beëindiging van de overeenkomst; gegevens met een wettelijke bewaarplicht 7 jaar');
    });
    it(`${name}: support chat seven years`, () => {
      expect(rows.find(row => row[0] === 'Ondersteuningschat')?.[1]).toBe('7 jaar');
    });
    it(`${name}: logs seven years`, () => {
      expect(rows.find(row => row[0] === 'Logbestanden')?.[1]).toBe('7 jaar; daarna automatisch en veilig verwijderd');
    });
  }
});