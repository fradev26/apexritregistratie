import { beforeEach, describe, expect, it, vi } from 'vitest';

const captured: string[] = [];

vi.mock('jspdf', () => ({
  default: class MockPdf {
    internal = { pageSize: { getWidth: () => 297, getHeight: () => 210 } };
    lastAutoTable = { finalY: 90 };
    setDrawColor() { return this; }
    setLineWidth() { return this; }
    line() { return this; }
    setFont() { return this; }
    setFontSize() { return this; }
    setTextColor() { return this; }
    text(value: string | string[]) { captured.push(Array.isArray(value) ? value.join(' ') : value); return this; }
    getTextWidth(value: string) { return value.length * 2; }
    save() { return this; }
  },
}));

vi.mock('jspdf-autotable', () => ({
  default: (doc: { text: (value: string) => void; lastAutoTable: { finalY: number } }, options: { head?: unknown[][]; body?: unknown[][]; startY?: number }) => {
    const emit = (cell: unknown) => {
      if (cell && typeof cell === 'object' && 'content' in cell) doc.text(String((cell as { content: unknown }).content));
      else doc.text(String(cell ?? ''));
    };
    options.head?.flat().forEach(emit);
    options.body?.flat().forEach(emit);
    doc.lastAutoTable = { finalY: (options.startY ?? 0) + 30 };
  },
}));

import { generateRittenstaat, generateVervoersbewijs, type CompanyDocumentInfo, type RideForDocument } from '@/lib/rideDocuments';

const company: CompanyDocumentInfo = {
  name: 'Taxi Voorbeeld', kbo_number: '0123456789', btw_number: 'BE0123456789',
  contact_email: 'info@example.be', contact_phone: '+32 2 123 45 67', address_line1: 'Markt 1',
  postal_code: '1000', city: 'Brussel', exploitatievergunning_nummer: 'V-123',
  vat_rate_passenger: 6, complaint_authority: 'Klachtenloket', complaint_phone: '1700',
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

beforeEach(() => captured.splice(0));

describe('vervoersbewijs', () => {
  it('bevat alle referentielabels en de berekende btw-totalen', () => {
    generateVervoersbewijs(company, ride);
    const text = captured.join('\n');
    ['VERVOERSBEWIJS #RIT-001', 'Reiziger:', 'Marie Janssens', 'Datum:', 'Ritnummer:', 'Chauffeur:',
      'Kenteken:', 'Identificatienummer:', 'Traject', 'Tijdstip', 'Ophaaladres:', 'Latitude: 50.850300',
      'Longitude: 4.351700', 'Bestemmingsadres:', 'Totale kilometers:', '0.00', 'Prijs',
      'Exclusief BTW', '€ 0.94', 'BTW 6%', '€ 0.06', 'Te betalen bedrag:', '€ 1.00',
      'Wij danken u voor het vertrouwen', 'Klachtenloket', '1700', 'APEX Tracker', 'Afgedrukt op:'].forEach((label) => expect(text).toContain(label));
    expect(text).not.toContain('Apex Ritregistratie');
  });

  it('toont INSTAPRIT zonder klant', () => {
    generateVervoersbewijs(company, { ...ride, customer_name: null });
    expect(captured.join('\n')).toContain('INSTAPRIT');
  });
});

describe('rittenstaat', () => {
  it('bevat alle kolommen en correcte totalen voor elf cashritten bij nul kilometer', () => {
    generateRittenstaat(company, Array.from({ length: 11 }, (_, i) => ({ ...ride, ritnummer: `RIT-${i + 1}`, customer_name: i === 0 ? null : ride.customer_name })), 'D-20260115-7-12');
    const text = captured.join('\n');
    ['Email:', 'Telefoon:', 'Vergunning:', 'Wagen:', 'Aanvang:', "Pauze '", 'Diensturen:', 'Overig',
      'Chauffeur:', 'Einde:', 'Prestatie:', 'Verrekenen:', 'Rit', 'Datum/Tijd', 'Ophaaladres',
      'Bestemming', '€', 'F', 'V', 'L', 'R', 'Bedrag', 'KM', 'TT', 'TB', 'TV', 'S', 'Extern', 'Min',
      'INSTAPRIT', 'I', 'Aantal ritten: 11', 'Contant:', '11.00', 'Verschil:', 'Totaal:', 'KM/res:',
      'Totaal intern:', 'Boordcomputer', 'Beladen:', 'Onbeladen:', 'APEX Tracker'].forEach((label) => expect(text).toContain(label));
    const kmResIndex = captured.indexOf('KM/res:');
    expect(captured.slice(kmResIndex, kmResIndex + 2)).toEqual(['KM/res:', '-']);
    expect(text).not.toContain('Cannot divide');
  });
});