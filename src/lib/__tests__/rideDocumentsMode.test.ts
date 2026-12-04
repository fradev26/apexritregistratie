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

  it('klachtvermelding vereist gemeente én klachtenorgaan, elk met telefoon; spaties tellen niet', () => {
    const full = { ...base, licensing_municipality: 'Gemeente Gent', licensing_municipality_phone: '09 210 10 10', complaint_authority: 'Klachtenorgaan', complaint_phone: '1700' };
    expect(hasComplaintAuthority(full)).toBe(true);
    expect(hasComplaintAuthority({ ...full, complaint_phone: '  ' })).toBe(false);
    expect(hasComplaintAuthority({ ...full, licensing_municipality: null })).toBe(false);
    expect(getMissingDocumentFields(full, 'vervoersbewijs')).toEqual([]);
  });
});
