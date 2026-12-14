import { beforeEach, describe, expect, it, vi } from 'vitest';

const captured: string[] = [];
const pages: number[] = [];
let tableHeight = 30;

vi.mock('jspdf', () => ({
  default: class MockPdf {
    internal = { pageSize: { getWidth: () => 297, getHeight: () => 210 } };
    lastAutoTable = { finalY: 90 };
    setDrawColor() { return this; }
    setLineWidth() { return this; }
    line() { return this; }
    addPage() { pages.push(this.lastAutoTable.finalY); return this; }
    setFont() { return this; }
    setFontSize() { return this; }
    setTextColor() { return this; }
    text(value: string | string[]) { captured.push(Array.isArray(value) ? value.join(' ') : value); return this; }
    getTextWidth(value: string) { return value.length * 2; }
    save() { return this; }
  },
}));

vi.mock('jspdf-autotable', () => ({
  default: (doc: { text: (value: string) => void; lastAutoTable: { finalY: number } }, options: { head?: unknown[][]; body?: unknown[][]; startY?: number; didDrawPage?: () => void }) => {
    const emit = (cell: unknown) => {
      if (cell && typeof cell === 'object' && 'content' in cell) doc.text(String((cell as { content: unknown }).content));
      else doc.text(String(cell ?? ''));
    };
    options.head?.flat().forEach(emit);
    options.body?.flat().forEach(emit);
    doc.lastAutoTable = { finalY: (options.startY ?? 0) + tableHeight };
    options.didDrawPage?.();
  },
}));

import { generateRittenstaat, generateVervoersbewijs, type CompanyDocumentInfo, type RideForDocument } from '@/lib/rideDocuments';

const company: CompanyDocumentInfo = {
  name: 'Taxi Voorbeeld', kbo_number: '0123456789', btw_number: 'BE0123456789',
  contact_email: 'info@example.be', contact_phone: '+32 2 123 45 67', address_line1: 'Markt 1',
  postal_code: '1000', city: 'Brussel', exploitatievergunning_nummer: 'V-123',
  vat_rate_passenger: 6, complaint_authority: 'Klachtenloket', complaint_phone: '1700',
  licensing_municipality: 'Gemeente Brussel', licensing_municipality_phone: '02 279 22 11',
};

const ride: RideForDocument = {
  ritnummer: 'RIT-001', customer_name: 'Marie Janssens', pickup_address: 'Markt 1, 1000 Brussel',
  dropoff_address: 'Stationstraat 2, 9000 Gent', assigned_at: '2026-01-15T08:50:00Z',
  start_time: '2026-01-15T09:00:00Z', end_time: '2026-01-15T09:15:00Z',
  start_lat: 50.8503, start_lng: 4.3517, end_lat: 51.0543, end_lng: 3.7174,
  driver_name: 'Jan Peeters', driver_first_name: 'Jan', driver_last_name: 'Peeters',
  driver_internal_number: '7', vehicle_nummerplaat: '1-ABC-123', vehicle_brand: 'Toyota',
  vehicle_model: 'Prius', vehicle_internal_number: '12', bestuurderspasnummer: 'BP123',
  afstand_km: 0, price_eur: 1, payment_method: 'cash', ride_status: 'completed',
};

beforeEach(() => { captured.splice(0); pages.splice(0); tableHeight = 30; });

describe('vervoersbewijs', () => {
  it('bevat alle referentielabels en de berekende btw-totalen', () => {
    generateVervoersbewijs(company, ride);
    const text = captured.join('\n');
    ['VERVOERSBEWIJS #RIT-001', 'Reiziger:', 'Marie Janssens', 'Datum:', 'Ritnummer:', 'Chauffeur:',
      'Kenteken:', 'Identificatienummer:', 'Traject', 'Tijdstip', 'Ophaaladres:', 'Latitude: 50.850300',
      'Longitude: 4.351700', 'Bestemmingsadres:', 'Totale kilometers:', '0.00', 'Prijs',
      'Exclusief BTW', '€ 0.94', 'BTW 6%', '€ 0.06', 'Te betalen bedrag:', '€ 1.00',
      'Wij danken u voor het vertrouwen', '1700', 'APEX Tracker', 'Afgedrukt op:'].forEach((label) => expect(text).toContain(label));
    expect(text).not.toContain('Apex Ritregistratie');
  });

  it('vermeldt onder "Klachten" de vergunningverlenende gemeente, het klachtenorgaan en de tussenpersoon', () => {
    generateVervoersbewijs({ ...company, complaint_intermediary: 'Taxi App BV, 02 000 00 00' }, ride);
    const text = captured.join('\n');
    ['Klachten', 'Vergunningverlenende gemeente:', 'Gemeente Brussel, tel. 02 279 22 11', 'Klachtenorgaan:', 'tel. 1700', 'Tussenpersoon:', 'Taxi App BV'].forEach((label) => expect(text).toContain(label));
  });

  it('drukt de naam van het klachtenorgaan niet af (geen "Klachtenorgaan: Klachtenorgaan")', () => {
    generateVervoersbewijs({ ...company, complaint_authority: 'Klachtenorgaan' }, ride);
    const text = captured.join('\n');
    expect(text).not.toContain('Klachtenloket');
    expect(text).not.toMatch(/Klachtenorgaan:\s*Klachtenorgaan/);
  });

  it('vermeldt de klachtgegevens ook op het vervoersbewijs voor de vergunningsaanvraag', () => {
    generateVervoersbewijs(company, ride, { mode: 'application' });
    const text = captured.join('\n');
    ['Klachten', 'Vergunningverlenende gemeente:', 'Gemeente Brussel, tel. 02 279 22 11', 'Klachtenorgaan:', 'tel. 1700'].forEach((label) => expect(text).toContain(label));
  });

  it('toont INSTAPRIT zonder klant', () => {
    generateVervoersbewijs(company, { ...ride, customer_name: null });
    expect(captured.join('\n')).toContain('INSTAPRIT');
  });
});

describe('rittenstaat', () => {
  const rides = Array.from({ length: 11 }, (_, i) => ({ ...ride, ritnummer: `RIT-${i + 1}` }));

  it('bevat de gegevens van de dienststaat (art. 34) en correcte totalen', () => {
    generateRittenstaat(company, rides, 'D-20260115-7-12');
    const text = captured.join('\n');
    ['RITTENSTAAT', 'D-20260115-7-12', 'Taxi Voorbeeld', 'Email:', 'Telefoon:', 'Vergunning:', 'V-123',
      'Voertuig:', '1-ABC-123 (Toyota Prius)', 'Bestuurder:', 'Peeters Jan', 'Begin dienst:', 'Einde dienst:',
      'Rustpauze:', 'Diensturen:', 'KM-stand begin:', 'KM-stand einde:',
      'Nr', 'Ritnummer', 'Datum', 'Begin', 'Einde', 'Instapplaats', 'Uitstapplaats', 'Opn.', 'KM', 'Prijs (€)',
      'Markt 1\n1000 Brussel', 'Aantal ritten:', '11', 'Aantal opnemingen:', 'Beladen afstand (km):',
      'Totaal eindprijzen (€):', '11.00', 'APEX Tracker'].forEach((label) => expect(text).toContain(label));
  });

  it('bevat geen kas- of boordcomputervelden meer', () => {
    generateRittenstaat(company, rides, 'D-1');
    const text = captured.join('\n');
    ['Contant:', 'Afgedragen:', 'Afgestort:', 'Verschil:', 'Boordcomputer', 'Totaal intern:', 'KM/res:',
      'Verrekenen:', 'Overig', 'Extern', 'INSTAPRIT', 'KBO'].forEach((label) => expect(text).not.toContain(label));
  });

  it('toont "In aanvraag" zonder vergunningsnummer', () => {
    generateRittenstaat({ ...company, exploitatievergunning_nummer: null }, rides, 'D-1');
    expect(captured).toContain('In aanvraag');
  });

  it('zet de totalen op een nieuwe pagina als ze niet meer passen (geen overlap met de voettekst)', () => {
    tableHeight = 140; // tabel eindigt op y=187 van 210
    generateRittenstaat(company, rides, 'D-1');
    expect(pages).toHaveLength(1);
  });

  it('neemt de kilometerstand en de totale afstand uit de dienst over', () => {
    generateRittenstaat(company, rides, 'D-1', { shift: { started_at: '2026-01-15T08:30:00Z', ended_at: '2026-01-15T17:00:00Z', start_odometer_km: 120450, end_odometer_km: 120612 } });
    const kmIndex = captured.indexOf('KM-stand begin:');
    expect(captured[kmIndex + 1]).toBe('120450');
    expect(captured[captured.indexOf('KM-stand einde:') + 1]).toBe('120612');
    expect(captured[captured.indexOf('Totaal afgelegde afstand (km):') + 1]).toBe('162');
  });

  it('vergunningsdocumenten: geen kilometerstand of totale afstand', () => {
    generateRittenstaat(company, rides, 'D-1', { mode: 'application', shift: { started_at: '2026-01-15T08:30:00Z', ended_at: null, start_odometer_km: 1, end_odometer_km: null } });
    const text = captured.join('\n');
    ['KM-stand begin:', 'KM-stand einde:', 'Totaal afgelegde afstand (km):'].forEach((label) => expect(text).not.toContain(label));
    expect(text).toContain('Beladen afstand (km):');
  });

  it('blijft op één pagina als er plaats genoeg is', () => {
    generateRittenstaat(company, rides, 'D-1');
    expect(pages).toHaveLength(0);
  });
});
