import { describe, expect, it } from 'vitest';
import { getMissingDocumentFields, hasComplaintAuthority, type CompanyDocumentInfo } from '../rideDocuments';

const base: CompanyDocumentInfo = {
  name: 'Test Taxi',
  kbo_number: '0123456789',
  btw_number: 'BE0123456789',
  address_line1: 'Voorbeeldstraat 1',
  postal_code: '9000',
  city: 'Gent',
};

describe('getMissingDocumentFields', () => {
  it('operational: vergunningsnummer en klachteninstantie zijn verplicht', () => {
    expect(getMissingDocumentFields(base, 'rittenstaat')).toEqual(['vergunningsnummer']);
    expect(getMissingDocumentFields(base, 'vervoersbewijs')).toEqual(['klachteninstantie']);
  });

  it('application: zonder vergunning of klachteninstantie toch downloadbaar (vergunningsaanvraag)', () => {
    expect(getMissingDocumentFields(base, 'rittenstaat', 'application')).toEqual([]);
    expect(getMissingDocumentFields(base, 'vervoersbewijs', 'application')).toEqual([]);
  });

  it('application: bedrijfsadres en BTW-nummer blijven verplicht', () => {
    const incomplete = { ...base, btw_number: null, city: null };
    expect(getMissingDocumentFields(incomplete, 'rittenstaat', 'application')).toEqual(['bedrijfsadres', 'BTW-nummer']);
  });

  it('klachteninstantie vereist naam én telefoon, spaties tellen niet', () => {
    expect(hasComplaintAuthority({ ...base, complaint_authority: 'Gemeente', complaint_phone: '  ' })).toBe(false);
    expect(hasComplaintAuthority({ ...base, complaint_authority: 'Gemeente', complaint_phone: '09 000 00 00' })).toBe(true);
  });
});
