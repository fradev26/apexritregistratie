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
  complaint_authority?: string | null;
  complaint_phone?: string | null;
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
  value: (ride: RideForDocument) => [string, string];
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
 * nog niet en de klachteninstantie is optioneel; alleen bedrijfsadres en BTW-nummer blokkeren.
 */
export type DocumentMode = 'operational' | 'application';

export function hasComplaintAuthority(company: CompanyDocumentInfo): boolean {
  return Boolean(company.complaint_authority?.trim() && company.complaint_phone?.trim());
}

export function getMissingDocumentFields(
  company: CompanyDocumentInfo,
  kind: 'vervoersbewijs' | 'rittenstaat',
  mode: DocumentMode = 'operational',
): string[] {
  const missing: string[] = [];
  if (!companyAddress(company) || !company.postal_code || !company.city) missing.push('bedrijfsadres');
  if (!company.btw_number) missing.push('BTW-nummer');
  if (mode === 'application') return missing;
  if (kind === 'rittenstaat' && !company.exploitatievergunning_nummer?.trim()) missing.push('vergunningsnummer');
  if (kind === 'vervoersbewijs' && !hasComplaintAuthority(company)) missing.push('klachteninstantie');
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

export function generateVervoersbewijs(company: CompanyDocumentInfo, ride: RideForDocument): jsPDF {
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
  if (!hasComplaintAuthority(company)) {
    addFooter(doc);
    return doc;
  }
  doc.text('Wilt u klacht indienen dan kunt u dit doen bij', MARGIN, y);
  let x = MARGIN + doc.getTextWidth('Wilt u klacht indienen dan kunt u dit doen bij ');
  doc.setFont('helvetica', 'bold');
  doc.text(safe(company.complaint_authority), x, y);
  x += doc.getTextWidth(`${safe(company.complaint_authority)} `);
  doc.setFont('helvetica', 'normal');
  doc.text('via telefoonnummer', x, y);
  x += doc.getTextWidth('via telefoonnummer ');
  doc.setFont('helvetica', 'bold');
  doc.text(`${safe(company.complaint_phone)}.`, x, y);
  addFooter(doc);
  return doc;
}

const paymentCode: Record<string, string> = { cash: 'C', card: 'P', contract: 'R', app: 'A' };

export const RIDE_COLUMNS: RideColumn[] = [
  { key: 'rit', head: 'Rit', width: 20, align: 'left', value: (r) => [safe(r.ritnummer), safe(r.customer_name || 'INSTAPRIT')] },
  { key: 'date', head: 'Datum/Tijd', width: 17, align: 'left', value: (r) => [formatShortDateTime(r.start_time), '-'] },
  { key: 'pickup', head: 'Ophaaladres', width: 31, align: 'left', value: (r) => { const a = splitAddress(r.pickup_address); return [a.street, a.city]; } },
  { key: 'dropoff', head: 'Bestemming', width: 31, align: 'left', value: (r) => { const a = splitAddress(r.dropoff_address); return [a.street, a.city]; } },
  { key: 'payment', head: '€', width: 7, align: 'center', value: (r) => [r.payment_method ? paymentCode[r.payment_method] ?? '-' : '-', '-'] },
  { key: 'f', head: 'F', width: 6, align: 'center', value: () => ['', '-'] },
  { key: 'v', head: 'V', width: 6, align: 'center', value: (r) => [r.customer_name ? 'B' : 'I', '-'] },
  { key: 'l', head: 'L', width: 6, align: 'right', value: () => ['1', '-'] },
  { key: 'r', head: 'R', width: 6, align: 'right', value: () => ['0', '-'] },
  { key: 'amount', head: 'Bedrag', width: 14, align: 'right', value: (r) => [amount(r.price_eur), '-'] },
  { key: 'km', head: 'KM', width: 12, align: 'right', value: (r) => [amount(r.afstand_km), '-'] },
  { key: 'tt', head: 'TT', width: 10, align: 'center', value: (r) => [formatTime(r.assigned_at || r.start_time), '-'] },
  { key: 'tb', head: 'TB', width: 10, align: 'center', value: (r) => [formatTime(r.start_time), '-'] },
  { key: 'tv', head: 'TV', width: 10, align: 'center', value: (r) => [formatTime(r.end_time), '-'] },
  { key: 's', head: 'S', width: 7, align: 'center', value: (r) => [r.end_time || r.ride_status === 'completed' ? 'V' : 'L', '-'] },
  { key: 'external', head: 'Extern', width: 13, align: 'right', value: () => ['0.00', '-'] },
  { key: 'min', head: 'Min', width: 8, align: 'right', value: () => ['0', '-'] },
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

function drawPairs(doc: jsPDF, pairs: Array<[string, string]>, x: number, y: number, width: number, heading?: string) {
  if (heading) {
    doc.setFont('helvetica', 'bold');
    doc.text(heading, x, y);
    y += 5;
  }
  pairs.forEach(([label, value], index) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, x, y + index * 5);
    doc.setFont('helvetica', 'normal');
    doc.text(value, x + width, y + index * 5, { align: 'right' });
  });
}

export function generateRittenstaat(company: CompanyDocumentInfo, rides: RideForDocument[], dienstnummer: string): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const sorted = [...rides].sort((a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? ''));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const pageWidth = doc.internal.pageSize.getWidth();
  const address = companyAddress(company);
  doc.setTextColor(...TEXT);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(safe(company.name), MARGIN, 15);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text(safe(address), MARGIN, 20); doc.text(safe([company.postal_code, company.city].filter(Boolean).join(' ')), MARGIN, 24);
  drawPairs(doc, [['Email:', safe(company.contact_email)], ['Telefoon:', safe(company.contact_phone)], ['Vergunning:', company.exploitatievergunning_nummer?.trim() || LICENCE_PENDING_LABEL]], 105, 15, 62);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  doc.text(safe(dienstnummer), pageWidth - MARGIN, 15, { align: 'right' });
  doc.text(`KBO ${safe(company.kbo_number)}`, pageWidth - MARGIN, 21, { align: 'right' });

  const serviceMinutes = minutesBetween(first?.start_time, last?.end_time);
  const vehiclePrefix = first?.vehicle_internal_number ? `${first.vehicle_internal_number} - ` : '';
  const vehicleText = `${vehiclePrefix}${[first?.vehicle_brand, first?.vehicle_model].filter(Boolean).join(' ')} ( ${safe(first?.vehicle_nummerplaat)})`.trim();
  const driverBase = first?.driver_last_name || first?.driver_first_name
    ? [first.driver_last_name, first.driver_first_name].filter(Boolean).join(' ')
    : safe(first?.driver_name);
  const driverText = `${driverBase}${first?.driver_internal_number ? ` (${first.driver_internal_number})` : ''}`;
  doc.setFontSize(8);
  const line1: Array<[string, string]> = [['Wagen:', vehicleText], ['Aanvang:', formatDateTime(first?.start_time)], ["Pauze '", '0'], ['Diensturen:', duration(serviceMinutes)], ['Overig', "0 '"]];
  const line2: Array<[string, string]> = [['Chauffeur:', driverText], ['Einde:', formatDateTime(last?.end_time)], ['Prestatie:', duration(serviceMinutes)], ['Verrekenen:', "0 '"]];
  const xs = [MARGIN, 92, 166, 205, 256];
  line1.forEach(([label, value], i) => { doc.setFont('helvetica', 'bold'); doc.text(label, xs[i], 34); doc.setFont('helvetica', 'normal'); doc.text(value, xs[i] + (i === 0 ? 16 : 18), 34); });
  line2.forEach(([label, value], i) => { doc.setFont('helvetica', 'bold'); doc.text(label, xs[i], 40); doc.setFont('helvetica', 'normal'); doc.text(value, xs[i] + (i === 0 ? 20 : 18), 40); });

  const head = [RIDE_COLUMNS.map((column) => column.head)];
  const body = sorted.flatMap((ride) => [
    RIDE_COLUMNS.map((column) => column.value(ride)[0]),
    RIDE_COLUMNS.map((column) => column.value(ride)[1]),
  ]);
  const columnStyles = Object.fromEntries(RIDE_COLUMNS.map((column, index) => [index, { cellWidth: column.width, halign: column.align }]));
  autoTable(doc, {
    startY: 47, head, body, theme: 'plain',
    headStyles: { fillColor: [255, 255, 255], textColor: TEXT, font: 'helvetica', fontStyle: 'bold', fontSize: 6.5, cellPadding: { top: 0.6, bottom: 0.6, left: 0.4, right: 0.4 }, lineWidth: { bottom: 0.2 }, lineColor: TEXT },
    bodyStyles: { textColor: TEXT, font: 'helvetica', fontSize: 6.5, cellPadding: { top: 0.35, bottom: 0.35, left: 0.4, right: 0.4 }, minCellHeight: 2.8 },
    columnStyles, margin: { left: MARGIN, right: MARGIN },
  });
  const tableEnd = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const sum = (pick: (ride: RideForDocument) => number | null | undefined) => sorted.reduce((total, ride) => total + (pick(ride) ?? 0), 0);
  const totalPrice = sum((ride) => ride.price_eur);
  const totalKm = sum((ride) => ride.afstand_km);
  const cash = sum((ride) => ride.payment_method === 'cash' ? ride.price_eur : 0);
  const contract = sum((ride) => ride.payment_method === 'contract' ? ride.price_eur : 0);
  const card = sum((ride) => ride.payment_method === 'card' ? ride.price_eur : 0);
  const totalY = tableEnd + 5;
  doc.setDrawColor(...TEXT); doc.line(MARGIN, tableEnd + 1.5, pageWidth - MARGIN, tableEnd + 1.5);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.text(`Aantal ritten: ${sorted.length}`, MARGIN, totalY);
  const totalsByKey: Record<string, string> = { l: String(sorted.length), r: '0', amount: totalPrice.toFixed(2), km: totalKm.toFixed(2), external: '0.00' };
  let cursor = MARGIN;
  RIDE_COLUMNS.forEach((column) => { const value = totalsByKey[column.key]; if (value) doc.text(value, cursor + column.width - 1, totalY, { align: 'right' }); cursor += column.width; });

  const blockY = totalY + 10;
  doc.setFontSize(8);
  drawPairs(doc, [['Contant:', cash.toFixed(2)], ['Rekening:', contract.toFixed(2)], ['Kosten:', '0.00']], MARGIN, blockY, 48);
  drawPairs(doc, [['Afgedragen:', '0.00'], ['Afgestort:', '0.00'], ['Verschil:', cash.toFixed(2)]], 76, blockY, 45);
  drawPairs(doc, [['KM start:', '-'], ['KM einde:', '-'], ['Kilometers:', totalKm.toFixed(2)]], 140, blockY, 42);
  drawPairs(doc, [['Pin:', card.toFixed(2)], ['Kredietkaart:', '0.00'], ['Contant:', cash.toFixed(2)], ['Rekening:', contract.toFixed(2)]], 198, blockY, 42, 'Boordcomputer');
  drawPairs(doc, [['Beladen:', totalKm.toFixed(0)], ['Onbeladen:', '-']], 254, blockY + 5, 28);

  const bottomY = Math.min(blockY + 32, doc.internal.pageSize.getHeight() - 21);
  doc.line(MARGIN, bottomY - 5, pageWidth - MARGIN, bottomY - 5);
  doc.setFont('helvetica', 'bold');
  doc.text('Totaal:', MARGIN, bottomY); doc.text((cash + contract).toFixed(2), 58, bottomY, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.text('KM/res:', 76, bottomY); doc.text(totalKm === 0 ? '-' : (totalPrice / totalKm).toFixed(2), 121, bottomY, { align: 'right' });
  doc.setFont('helvetica', 'bold'); doc.text('Totaal intern:', 140, bottomY); doc.text((cash + contract).toFixed(2), 182, bottomY, { align: 'right' });
  doc.text('Totaal:', 235, bottomY); doc.text(totalKm.toFixed(0), pageWidth - MARGIN, bottomY, { align: 'right' });
  doc.line(MARGIN, bottomY + 3, pageWidth - MARGIN, bottomY + 3);
  addFooter(doc);
  return doc;
}

export function downloadVervoersbewijs(company: CompanyDocumentInfo, ride: RideForDocument) {
  generateVervoersbewijs(company, ride).save(`vervoersbewijs_${ride.ritnummer}.pdf`);
}

export function downloadRittenstaat(company: CompanyDocumentInfo, rides: RideForDocument[], dienstnummer: string) {
  generateRittenstaat(company, rides, dienstnummer).save(`rittenstaat_${dienstnummer}_${formatDate(new Date().toISOString()).split('-').reverse().join('')}.pdf`);
}

export function getDienstnummer(ride: RideForDocument): string {
  const p = parts(ride.start_time);
  const day = p ? `${p.year}${p.month}${p.day}` : 'ONBEKEND';
  const driver = (ride.driver_internal_number || ride.bestuurderspasnummer || ride.driver_name || 'chauffeur').replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase();
  const vehicle = (ride.vehicle_internal_number || ride.vehicle_nummerplaat || 'wagen').replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase();
  return `D-${day}-${driver}-${vehicle}`;
}