import { describe, it, expect } from 'vitest';
import { complaintFormState, toComplaintPatch } from '../ComplaintSettingsCard';

const full = { municipality: 'Gemeente Gent', municipalityPhone: '09 210 10 10', authority: 'Klachtenloket', phone: '1700', intermediary: '' };

describe('klachtvermelding in Instellingen', () => {
  it('is compleet als de vier verplichte velden ingevuld zijn', () => {
    expect(complaintFormState(full)).toBe('complete');
  });
  it('is onvolledig als een verplicht veld ontbreekt', () => {
    expect(complaintFormState({ ...full, phone: '  ' })).toBe('incomplete');
  });
  it('mag volledig leeg (wissen), maar niet met enkel een tussenpersoon', () => {
    const empty = { municipality: '', municipalityPhone: '', authority: '', phone: '', intermediary: '' };
    expect(complaintFormState(empty)).toBe('empty');
    expect(complaintFormState({ ...empty, intermediary: 'Taxi App BV' })).toBe('incomplete');
  });
  it('trimt waarden en bewaart lege velden als null', () => {
    expect(toComplaintPatch({ ...full, authority: ' Klachtenloket ' })).toEqual({
      licensing_municipality: 'Gemeente Gent',
      licensing_municipality_phone: '09 210 10 10',
      complaint_authority: 'Klachtenloket',
      complaint_phone: '1700',
      complaint_intermediary: null,
    });
  });
});
