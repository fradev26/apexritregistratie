import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface CompanyDocumentInfo {
  name: string;
  kbo_number: string;
  btw_number?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  address_line1?: string | null;
  address_line2?: string | null;
  postal_code?: string | null;
  city?: string | null;
  exploitatievergunning_nummer?: string | null;
  vat_rate_passenger?: number | null;
  /** Klachtenorgaan (art. 35, §1, 12°). */
  complaint_authority?: string | null;
  complaint_phone?: string | null;
  /** Vergunningverlenende gemeente (art. 35, §1, 12°). */
  licensing_municipality?: string | null;
  licensing_municipality_phone?: string | null;
  /** Tussenpersoon (optioneel, enkel als er een is). */
  complaint_intermediary?: string | null;
}

/** Dienst met kilometerstand (art. 34) — bron: driver_shifts. */
export interface ShiftForDocument {
  started_at: string;
  ended_at: string | null;
  start_odometer_km: number;
  end_odometer_km: number | null;
}

export interface RideForDocument {
  ritnummer: string;
  customer_name?: string | null;
  pickup_address?: string | null;
  dropoff_address?: string | null;
  assigned_at?: string | null;
  start_time: string | null;
  end_time: string | null;
  start_lat?: number | null;
  start_lng?: number | null;
  end_lat?: number | null;
  end_lng?: number | null;
  driver_name: string;
  driver_first_name?: string | null;
  driver_last_name?: string | null;
  driver_internal_number?: string | null;
  vehicle_nummerplaat: string;
  vehicle_brand?: string | null;
  vehicle_model?: string | null;
  vehicle_internal_number?: string | null;
  bestuurderspasnummer?: string | null;
  afstand_km?: number | null;
  price_eur?: number | null;
  payment_method?: 'cash' | 'card' | 'contract' | 'app' | null;
  ride_status?: string | null;
}

export interface RideColumn {
  key: string;
  head: string;
  width: number;
  align: 'left' | 'center' | 'right';
  value: (ride: RideForDocument, index: number) => string;
}

const TZ = 'Europe/Brussels';
const MARGIN = 12;
const GREY: [number, number, number] = [238, 238, 238];
const TEXT: [number, number, number] = [30, 30, 30];
const MUTED: [number, number, number] = [105, 105, 105];

const safe = (value: unknown) => value == null || String(value).trim() === '' ? '-' : String(value).trim();
const amount = (value: number | null | undefined) => value == null ? '-' : value.toFixed(2);
const coordinate = (value: number | null | undefined) => value == null ? '-' : value.toFixed(6);
const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function parts(date: string | null | undefined) {
  if (!date) return null;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  return Object.fromEntries(new Intl.DateTimeFormat('nl-BE', {
    timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(parsed).map((part) => [part.type, part.value]));
}

function formatDate(date: string | null | undefined) {
  const p = parts(date);
  return p ? `${p.day}-${p.month}-${p.year}` : '-';
}

function formatDateTime(date: string | null | undefined) {
  const p = parts(date);
  return p ? `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute}` : '-';
}

function formatShortDateTime(date: string | null | undefined) {
  const p = parts(date);
  return p ? `${p.day}-${p.month} ${p.hour}:${p.minute}` : '-';
}

function formatTime(date: string | null | undefined) {
  const p = parts(date);
  return p ? `${p.hour}:${p.minute}` : '-';
}

function printedAt(now = new Date()) {
  const p = parts(now.toISOString());
  return p ? `${Number(p.day)}-${Number(p.month)}-${p.year} ${p.hour}:${p.minute}:${p.second}` : '-';
}

export function splitAddress(address?: string | null): { street: string; city: string } {
  if (!address?.trim()) return { street: '-', city: '-' };
  const clean = address.trim();
  const chunks = clean.split(',').map((part) => part.trim()).filter(Boolean);
  const postalIndex = chunks.findIndex((part) => /\b\d{4}\b/.test(part));
  if (postalIndex > 0) return { street: chunks.slice(0, postalIndex).join(', '), city: chunks.slice(postalIndex).join(', ') };
  const inline = clean.match(/^(.*?)(?:,?\s+)(\d{4}\s+.+)$/);
  return inline ? { street: inline[1].trim(), city: inline[2].trim() } : { street: clean, city: '-' };
}

function addFooter(doc: jsPDF) {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  doc.setDrawColor(170);
  doc.setLineWidth(0.2);
  doc.line(MARGIN, height - 14, width - MARGIN, height - 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text('APEX Tracker', MARGIN, height - 9);
  doc.text(`Afgedrukt op: ${printedAt()}`, width - MARGIN, height - 9, { align: 'right' });
}

function companyAddress(company: CompanyDocumentInfo) {
  return [company.address_line1, company.address_line2].filter((line) => line?.trim()).join(', ');
}

/**
 * 'operational': documenten bij gewone ritten — vergunningsnummer en klachteninstantie verplicht.
 * 'application': documenten voor de vergunningsaanvraag (testfase). Het vergunningsnummer bestaat dan
 * nog niet; de klachtvermelding staat wel op het vervoersbewijs (een aanvraag zonder werd door een
 * klant als onvolledig ervaren, dec 2026). Bedrijfsadres en BTW-nummer blokkeren.
 */
export type DocumentMode = 'operational' | 'application';

/**
 * Klachtvermelding volledig: vergunningverlenende gemeente met telefoon en telefoon van het klachtenorgaan.
 * De naam van het klachtenorgaan wordt niet meer gevraagd of afgedrukt (klanten vulden er "Klachtenorgaan" in,
 * wat op het vervoersbewijs "Klachtenorgaan: Klachtenorgaan, tel. …" gaf).
 */
export function hasComplaintAuthority(
  company: Pick<CompanyDocumentInfo, 'complaint_phone' | 'licensing_municipality' | 'licensing_municipality_phone'>,
): boolean {
  return Boolean(
    company.complaint_phone?.trim()
    && company.licensing_municipality?.trim() && company.licensing_municipality_phone?.trim(),
  );
}

export function getMissingDocumentFields(
  company: CompanyDocumentInfo,
  kind: 'vervoersbewijs' | 'rittenstaat',
  mode: DocumentMode = 'operational',
): string[] {
  const missing: string[] = [];
  if (!companyAddress(company) || !company.postal_code || !company.city) missing.push('bedrijfsadres');
  if (!company.btw_number) missing.push('BTW-nummer');
  if (kind === 'vervoersbewijs' && !hasComplaintAuthority(company)) missing.push('klachteninstantie');
  if (mode === 'application') return missing;
  if (kind === 'rittenstaat' && !company.exploitatievergunning_nummer?.trim()) missing.push('vergunningsnummer');
  return missing;
}

export const LICENCE_PENDING_LABEL = 'In aanvraag';

function drawCompanyRight(doc: jsPDF, company: CompanyDocumentInfo, top: number) {
  const x = doc.internal.pageSize.getWidth() - MARGIN;
  const lines = [
    { text: safe(company.name), bold: true },
    { text: companyAddress(company), bold: false },
    { text: [company.postal_code, company.city].filter(Boolean).join(', '), bold: false },
    { text: company.contact_phone ?? '', bold: false },
    { text: company.contact_email ?? '', bold: false },
    { text: company.btw_number ? `BTW-nummer: ${company.btw_number}` : '', bold: false },
  ].filter((line) => line.text);
  lines.forEach((line, index) => {
    doc.setFont('helvetica', line.bold ? 'bold' : 'normal');
    doc.setFontSize(index === 0 ? 10 : 8);
    doc.setTextColor(...TEXT);
    doc.text(line.text, x, top + index * 4.5, { align: 'right' });
  });
}

export function generateVervoersbewijs(company: CompanyDocumentInfo, ride: RideForDocument, options: { mode?: DocumentMode } = {}): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const pageWidth = doc.internal.pageSize.getWidth();
  drawCompanyRight(doc, company, 16);

  const infoTop = 50;
  doc.setTextColor(...TEXT);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`VERVOERSBEWIJS #${safe(ride.ritnummer)}`, MARGIN, infoTop);

  const infoX = 126;
  const info = [
    ['Reiziger', safe(ride.customer_name || 'INSTAPRIT')],
    ['Datum', formatDate(ride.start_time)],
    ['Ritnummer', safe(ride.ritnummer)],
    ['Chauffeur', safe(ride.driver_name)],
    ['Kenteken', safe(ride.vehicle_nummerplaat)],
    ['Identificatienummer', safe(ride.bestuurderspasnummer)],
  ];
  info.forEach(([label, value], index) => {
    const y = infoTop + index * 5;
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, infoX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(value, pageWidth - MARGIN, y, { align: 'right' });
  });

  const pickup = splitAddress(ride.pickup_address);
  const dropoff = splitAddress(ride.dropoff_address);
  autoTable(doc, {
    startY: 84,
    head: [['Traject', 'Tijdstip']],
    body: [
      [{ content: `Ophaaladres:\n${pickup.street}\n${pickup.city}`, styles: { fontStyle: 'bold' } }, formatTime(ride.start_time)],
      [`Latitude: ${coordinate(ride.start_lat)}\nLongitude: ${coordinate(ride.start_lng)}`, ''],
      [{ content: `Bestemmingsadres:\n${dropoff.street}\n${dropoff.city}`, styles: { fontStyle: 'bold' } }, formatTime(ride.end_time)],
      [`Latitude: ${coordinate(ride.end_lat)}\nLongitude: ${coordinate(ride.end_lng)}`, ''],
      ['Totale kilometers:', amount(ride.afstand_km)],
    ],
    theme: 'plain',
    headStyles: { fillColor: GREY, textColor: TEXT, font: 'helvetica', fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { textColor: TEXT, font: 'helvetica', fontSize: 8, cellPadding: 2.2 },
    columnStyles: { 0: { cellWidth: 145 }, 1: { halign: 'right', cellWidth: 40 } },
    margin: { left: MARGIN, right: MARGIN },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 4) data.cell.styles.fontStyle = 'bold';
    },
  });

  const trajectoryEnd = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const total = ride.price_eur;
  const vatRate = company.vat_rate_passenger ?? 6;
  const exclusive = total == null ? null : roundMoney(total / (1 + vatRate / 100));
  const vat = total == null || exclusive == null ? null : roundMoney(total - exclusive);
  autoTable(doc, {
    startY: trajectoryEnd + 7,
    head: [['Prijs', 'Prijs']],
    body: [
      ['Exclusief BTW', exclusive == null ? '-' : `€ ${exclusive.toFixed(2)}`],
      [`BTW ${Number(vatRate).toFixed(vatRate % 1 === 0 ? 0 : 2)}%`, vat == null ? '-' : `€ ${vat.toFixed(2)}`],
      [{ content: 'Te betalen bedrag:', styles: { fontStyle: 'bold', halign: 'right' } }, { content: total == null ? '-' : `€ ${total.toFixed(2)}`, styles: { fontStyle: 'bold', halign: 'right' } }],
    ],
    theme: 'plain',
    headStyles: { fillColor: GREY, textColor: TEXT, font: 'helvetica', fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { textColor: TEXT, font: 'helvetica', fontSize: 8, cellPadding: 2.5, lineColor: [190, 190, 190], lineWidth: { bottom: 0.15 } },
    columnStyles: { 0: { cellWidth: 145 }, 1: { halign: 'right', cellWidth: 40 } },
    margin: { left: MARGIN, right: MARGIN },
  });

  const priceEnd = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  let y = priceEnd + 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Wij danken u voor het vertrouwen en zien u graag nog eens terug. Niet tevreden over uw vervoer?', MARGIN, y);
  y += 4;
  doc.text('Wij ontvangen graag uw feedback.', MARGIN, y);
  y += 8;
  // Klachtvermelding (art. 35, §1, 12°) — ook op de documenten voor de vergunningsaanvraag.
  if (hasComplaintAuthority(company)) {
    doc.setFont('helvetica', 'bold');
    doc.text('Klachten', MARGIN, y);
    y += 4;
    const lines: Array<[string, string]> = [
      ['Vergunningverlenende gemeente:', `${safe(company.licensing_municipality)}, tel. ${safe(company.licensing_municipality_phone)}`],
      ['Klachtenorgaan:', `tel. ${safe(company.complaint_phone)}`],
    ];
    if (company.complaint_intermediary?.trim()) lines.push(['Tussenpersoon:', company.complaint_intermediary.trim()]);
    lines.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold'); doc.text(label, MARGIN, y);
      doc.setFont('helvetica', 'normal'); doc.text(value, MARGIN + 46, y);
      y += 4;
    });
  }
  addFooter(doc);
  return doc;
}

/**
 * Rittenstaat = dienststaat (art. 34 Besluit exploitatievoorwaarden IBP, 9 juni 2023).
 * Alleen de wettelijk gevraagde gegevens: exploitant (naam, adres, e-mail, telefoon), datum,
 * voertuig, bestuurder, begin/einde dienst, rustpauze, aantal ritten, eindprijs per rit,
 * aantal opnemingen, afgelegde (beladen) afstand en locatie begin/einde van elke rit.
 */
export const RIDE_COLUMNS: RideColumn[] = [
  { key: 'nr', head: 'Nr', width: 8, align: 'right', value: (_r, i) => String(i + 1) },
  { key: 'rit', head: 'Ritnummer', width: 36, align: 'left', value: (r) => safe(r.ritnummer) },
  { key: 'date', head: 'Datum', width: 16, align: 'left', value: (r) => formatDate(r.start_time) },
  { key: 'tb', head: 'Begin', width: 12, align: 'center', value: (r) => formatTime(r.start_time) },
  { key: 'tv', head: 'Einde', width: 12, align: 'center', value: (r) => formatTime(r.end_time) },
  { key: 'pickup', head: 'Instapplaats', width: 70, align: 'left', value: (r) => { const a = splitAddress(r.pickup_address); return [a.street, a.city].filter((x) => x !== '-').join('\n') || '-'; } },
  { key: 'dropoff', head: 'Uitstapplaats', width: 70, align: 'left', value: (r) => { const a = splitAddress(r.dropoff_address); return [a.street, a.city].filter((x) => x !== '-').join('\n') || '-'; } },
  { key: 'pickups', head: 'Opn.', width: 11, align: 'right', value: () => '1' },
  { key: 'km', head: 'KM', width: 16, align: 'right', value: (r) => amount(r.afstand_km) },
  { key: 'amount', head: 'Prijs (€)', width: 22, align: 'right', value: (r) => amount(r.price_eur) },
];

function minutesBetween(start?: string | null, end?: string | null) {
  if (!start || !end) return null;
  const diff = Math.max(0, new Date(end).getTime() - new Date(start).getTime());
  return Math.round(diff / 60000);
}

function duration(minutes: number | null) {
  if (minutes == null) return '-';
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function drawPairs(doc: jsPDF, pairs: Array<[string, string]>, x: number, y: number, width: number) {
  pairs.forEach(([label, value], index) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, x, y + index * 5);
    doc.setFont('helvetica', 'normal');
    doc.text(value, x + width, y + index * 5, { align: 'right' });
  });
}

/** Label + waarde naast elkaar, waarde links uitgelijnd op een vaste offset. */
function drawField(doc: jsPDF, label: string, value: string, x: number, y: number, offset: number) {
  doc.setFont('helvetica', 'bold'); doc.text(label, x, y);
  doc.setFont('helvetica', 'normal'); doc.text(value, x + offset, y);
}

export const RITTENSTAAT_SUMMARY_HEIGHT = 22;
const FOOTER_RESERVE = 18;

export function generateRittenstaat(
  company: CompanyDocumentInfo,
  rides: RideForDocument[],
  dienstnummer: string,
  options: { mode?: DocumentMode; shift?: ShiftForDocument | null } = {},
): jsPDF {
  const application = options.mode === 'application';
  const shift = application ? null : options.shift ?? null;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const sorted = [...rides].sort((a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? ''));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const address = companyAddress(company);
  doc.setTextColor(...TEXT);

  // Exploitant
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(safe(company.name), MARGIN, 15);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text(safe(address), MARGIN, 20); doc.text(safe([company.postal_code, company.city].filter(Boolean).join(' ')), MARGIN, 24);
  drawPairs(doc, [['Email:', safe(company.contact_email)], ['Telefoon:', safe(company.contact_phone)], ['Vergunning:', company.exploitatievergunning_nummer?.trim() || LICENCE_PENDING_LABEL]], 105, 15, 62);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
  doc.text('RITTENSTAAT', pageWidth - MARGIN, 15, { align: 'right' });
  doc.setFontSize(9);
  doc.text(safe(dienstnummer), pageWidth - MARGIN, 21, { align: 'right' });

  // Dienst
  const serviceStart = shift?.started_at ?? first?.start_time;
  const serviceEnd = shift?.ended_at ?? last?.end_time;
  const serviceMinutes = minutesBetween(serviceStart, serviceEnd);
  const km = (value: number | null | undefined) => value == null ? '-' : String(value);
  const vehicleModel = [first?.vehicle_brand, first?.vehicle_model].filter(Boolean).join(' ');
  const vehicleText = `${safe(first?.vehicle_nummerplaat)}${vehicleModel ? ` (${vehicleModel})` : ''}`;
  const driverText = first?.driver_last_name || first?.driver_first_name
    ? [first.driver_last_name, first.driver_first_name].filter(Boolean).join(' ')
    : safe(first?.driver_name);
  doc.setFontSize(8);
  drawField(doc, 'Voertuig:', vehicleText, MARGIN, 34, 20);
  drawField(doc, 'Bestuurder:', driverText, MARGIN, 40, 20);
  drawField(doc, 'Begin dienst:', formatDateTime(serviceStart), 105, 34, 24);
  drawField(doc, 'Einde dienst:', formatDateTime(serviceEnd), 105, 40, 24);
  drawField(doc, 'Rustpauze:', '0 min', 175, 34, 22);
  drawField(doc, 'Diensturen:', duration(serviceMinutes), 175, 40, 22);
  // Kilometerstand: niet nodig voor de vergunningsdocumenten (testritten zonder echte dienst).
  if (!application) {
    drawField(doc, 'KM-stand begin:', km(shift?.start_odometer_km), 225, 34, 28);
    drawField(doc, 'KM-stand einde:', km(shift?.end_odometer_km), 225, 40, 28);
  }

  // Ritten — één regel per rit, adres met plaats in dezelfde cel
  const head = [RIDE_COLUMNS.map((column) => column.head)];
  const body = sorted.map((ride, index) => RIDE_COLUMNS.map((column) => column.value(ride, index)));
  const columnStyles = Object.fromEntries(RIDE_COLUMNS.map((column, index) => [index, { cellWidth: column.width, halign: column.align }]));
  autoTable(doc, {
    startY: 47, head, body, theme: 'plain',
    headStyles: { fillColor: GREY, textColor: TEXT, font: 'helvetica', fontStyle: 'bold', fontSize: 7, cellPadding: 1 },
    bodyStyles: { textColor: TEXT, font: 'helvetica', fontSize: 7, cellPadding: 1, lineColor: [200, 200, 200], lineWidth: { bottom: 0.15 } },
    columnStyles, margin: { left: MARGIN, right: MARGIN, bottom: FOOTER_RESERVE },
    didDrawPage: () => addFooter(doc),
  });

  // Totalen — nooit over de tabel of de voettekst heen: anders naar een nieuwe pagina
  let y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  if (y + RITTENSTAAT_SUMMARY_HEIGHT > pageHeight - FOOTER_RESERVE) {
    doc.addPage();
    addFooter(doc);
    y = 20;
  }
  const sum = (pick: (ride: RideForDocument) => number | null | undefined) => sorted.reduce((total, ride) => total + (pick(ride) ?? 0), 0);
  const totalPrice = sum((ride) => ride.price_eur);
  const loadedKm = sum((ride) => ride.afstand_km);
  doc.setDrawColor(...TEXT); doc.line(MARGIN, y - 3, pageWidth - MARGIN, y - 3);
  doc.setFontSize(8);
  drawPairs(doc, [['Aantal ritten:', String(sorted.length)], ['Aantal opnemingen:', String(sorted.length)]], MARGIN, y + 2, 60);
  const totalKm = shift?.end_odometer_km != null ? shift.end_odometer_km - shift.start_odometer_km : null;
  drawPairs(doc, application
    ? [['Beladen afstand (km):', loadedKm.toFixed(2)]]
    : [['Beladen afstand (km):', loadedKm.toFixed(2)], ['Totaal afgelegde afstand (km):', km(totalKm)]], 105, y + 2, 70);
  drawPairs(doc, [['Totaal eindprijzen (€):', totalPrice.toFixed(2)]], 205, y + 2, pageWidth - MARGIN - 205);
  doc.line(MARGIN, y + 10, pageWidth - MARGIN, y + 10);
  return doc;
}

export function downloadVervoersbewijs(company: CompanyDocumentInfo, ride: RideForDocument, options: { mode?: DocumentMode } = {}) {
  generateVervoersbewijs(company, ride, options).save(`vervoersbewijs_${ride.ritnummer}.pdf`);
}

export function downloadRittenstaat(
  company: CompanyDocumentInfo,
  rides: RideForDocument[],
  dienstnummer: string,
  options: { mode?: DocumentMode; shift?: ShiftForDocument | null } = {},
) {
  generateRittenstaat(company, rides, dienstnummer, options).save(`rittenstaat_${dienstnummer}_${formatDate(new Date().toISOString()).split('-').reverse().join('')}.pdf`);
}

export function getDienstnummer(ride: RideForDocument): string {
  const p = parts(ride.start_time);
  const day = p ? `${p.year}${p.month}${p.day}` : 'ONBEKEND';
  const driver = (ride.driver_internal_number || ride.bestuurderspasnummer || ride.driver_name || 'chauffeur').replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase();
  const vehicle = (ride.vehicle_internal_number || ride.vehicle_nummerplaat || 'wagen').replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase();
  return `D-${day}-${driver}-${vehicle}`;
}