import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

interface CompanyInfo {
  name: string;
  kbo_number: string;
  btw_number?: string | null;
  contact_email: string;
  contact_phone?: string | null;
  address?: string;
}

interface RideForDocument {
  ritnummer: string;
  start_time: string | null;
  end_time: string | null;
  start_lat?: number | null;
  start_lng?: number | null;
  end_lat?: number | null;
  end_lng?: number | null;
  driver_name: string;
  vehicle_nummerplaat: string;
  bestuurderspasnummer?: string;
  afstand_km?: number | null;
  price_eur?: number | null;
}

const FONT_SIZE = {
  title: 16,
  subtitle: 11,
  normal: 9,
  small: 8,
};

const COLORS = {
  primary: [30, 41, 59] as [number, number, number],     // slate-800
  secondary: [100, 116, 139] as [number, number, number], // slate-500
  accent: [37, 99, 235] as [number, number, number],      // blue-600
  border: [203, 213, 225] as [number, number, number],    // slate-300
};

function addHeader(doc: jsPDF, company: CompanyInfo, title: string) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Company name
  doc.setFontSize(FONT_SIZE.title);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text(company.name.toUpperCase(), 14, 20);

  // Title right-aligned
  doc.setFontSize(FONT_SIZE.title);
  doc.setTextColor(...COLORS.accent);
  doc.text(title, pageWidth - 14, 20, { align: 'right' });

  // Company details
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.secondary);

  let y = 28;
  if (company.address) {
    doc.text(company.address, 14, y);
    y += 4;
  }
  if (company.contact_phone) {
    doc.text(`Telefoon: ${company.contact_phone}`, 14, y);
  }
  doc.text(`KBO: ${company.kbo_number}`, pageWidth - 14, 28, { align: 'right' });
  if (company.btw_number) {
    doc.text(`BTW: ${company.btw_number}`, pageWidth - 14, 32, { align: 'right' });
  }
  if (company.contact_email) {
    doc.text(`E-mail: ${company.contact_email}`, pageWidth - 14, 36, { align: 'right' });
  }

  // Divider line
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(14, 40, pageWidth - 14, 40);

  return 44; // next Y position
}

function addFooter(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(FONT_SIZE.small);
  doc.setTextColor(...COLORS.secondary);
  doc.text(
    `Apex Ritregistratie    ${format(new Date(), 'd-M-yyyy HH:mm:ss')}`,
    pageWidth / 2,
    pageHeight - 10,
    { align: 'center' }
  );
}

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '-';
  return format(new Date(dateStr), 'dd-MM-yyyy HH:mm', { locale: nl });
}

function formatTimeShort(dateStr: string | null): string {
  if (!dateStr) return '-';
  return format(new Date(dateStr), 'HH:mm');
}

function formatDateShort(dateStr: string | null): string {
  if (!dateStr) return '-';
  return format(new Date(dateStr), 'dd-MM');
}

// ─────────────────────────────────────────────────
// VERVOERSBEWIJS (Transport Proof / Receipt)
// ─────────────────────────────────────────────────

export function generateVervoersbewijs(
  company: CompanyInfo,
  ride: RideForDocument
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = addHeader(doc, company, 'VERVOERSBEWIJS');

  // Info table
  const infoRows = [
    ['Instaptijd:', formatDateTime(ride.start_time)],
    ['Datum:', ride.start_time ? format(new Date(ride.start_time), 'dd-MM-yyyy') : '-'],
    ['Uitstaptijd:', formatDateTime(ride.end_time)],
    ['Kenteken:', ride.vehicle_nummerplaat],
    ['Ritnummer:', ride.ritnummer],
    ['Bestuurder:', ride.driver_name],
    ['Afstand:', ride.afstand_km != null ? `${ride.afstand_km.toFixed(2)} km` : '-'],
    ['Ritprijs:', ride.price_eur != null ? `€ ${ride.price_eur.toFixed(2).replace('.', ',')}` : '-'],
  ];

  if (ride.bestuurderspasnummer) {
    infoRows.push(['Bestuurderspas:', ride.bestuurderspasnummer]);
  }

  autoTable(doc, {
    startY: y,
    body: infoRows,
    theme: 'plain',
    styles: { fontSize: FONT_SIZE.normal, cellPadding: 2 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 45, textColor: COLORS.primary },
      1: { cellWidth: 80, textColor: COLORS.primary },
    },
    margin: { left: 14, right: 14 },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // Locations
  if (ride.start_lat && ride.start_lng) {
    doc.setFontSize(FONT_SIZE.subtitle);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.accent);
    doc.text('Ophaaladres:', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(FONT_SIZE.normal);
    doc.setTextColor(...COLORS.primary);
    doc.text(`Lat / Lng: ${ride.start_lat.toFixed(5)} - ${ride.start_lng.toFixed(5)}`, 14, y);
    y += 8;
  }

  if (ride.end_lat && ride.end_lng) {
    doc.setFontSize(FONT_SIZE.subtitle);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.accent);
    doc.text('Bestemming:', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(FONT_SIZE.normal);
    doc.setTextColor(...COLORS.primary);
    doc.text(`Lat / Lng: ${ride.end_lat.toFixed(5)} - ${ride.end_lng.toFixed(5)}`, 14, y);
    y += 12;
  }

  // Thank-you text
  doc.setFontSize(FONT_SIZE.small);
  doc.setTextColor(...COLORS.secondary);
  doc.text(
    'Wij danken u voor het vertrouwen en zien u graag nog eens terug.',
    14, y
  );

  addFooter(doc);
  return doc;
}

// ─────────────────────────────────────────────────
// RITTENSTAAT (Trip Sheet / Shift Summary)
// ─────────────────────────────────────────────────

export function generateRittenstaat(
  company: CompanyInfo,
  rides: RideForDocument[],
  dienstnummer: string,
  driverName: string,
  vehicleNummerplaat: string
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  let y = addHeader(doc, company, 'RITTENSTAAT');

  // Sort rides by start_time
  const sorted = [...rides].sort((a, b) =>
    (a.start_time || '').localeCompare(b.start_time || '')
  );

  const firstRide = sorted[0];
  const lastRide = sorted[sorted.length - 1];

  // Service info
  const serviceInfo = [
    ['Dienstnummer:', dienstnummer],
    ['Datum:', firstRide?.start_time ? format(new Date(firstRide.start_time), 'dd-MM-yyyy') : '-'],
    ['Chauffeur:', driverName],
    ['Kenteken:', vehicleNummerplaat],
    ['Aanvang:', formatDateTime(firstRide?.start_time)],
    ['Einde:', formatDateTime(lastRide?.end_time)],
    ['Aantal ritten:', String(sorted.length)],
  ];

  autoTable(doc, {
    startY: y,
    body: serviceInfo,
    theme: 'plain',
    styles: { fontSize: FONT_SIZE.normal, cellPadding: 1.5 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 35, textColor: COLORS.primary },
      1: { cellWidth: 60, textColor: COLORS.primary },
    },
    margin: { left: 14, right: 14 },
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  // Rides table
  const tableHead = [['Rit', 'Datum', 'Vertrek', 'Aankomst', 'Chauffeur', 'Kenteken', 'Status']];
  const tableBody = sorted.map(ride => [
    ride.ritnummer,
    ride.start_time ? formatDateShort(ride.start_time) : '-',
    formatTimeShort(ride.start_time),
    formatTimeShort(ride.end_time),
    ride.driver_name,
    ride.vehicle_nummerplaat,
    ride.end_time ? 'V' : 'L',
  ]);

  autoTable(doc, {
    startY: y,
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontSize: FONT_SIZE.small,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: FONT_SIZE.small,
      textColor: COLORS.primary,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // slate-50
    },
    styles: { cellPadding: 2 },
    margin: { left: 14, right: 14 },
  });

  addFooter(doc);
  return doc;
}

// ─────────────────────────────────────────────────
// Download helpers
// ─────────────────────────────────────────────────

export function downloadVervoersbewijs(company: CompanyInfo, ride: RideForDocument) {
  const doc = generateVervoersbewijs(company, ride);
  doc.save(`vervoersbewijs_${ride.ritnummer}.pdf`);
}

export function downloadRittenstaat(
  company: CompanyInfo,
  rides: RideForDocument[],
  dienstnummer: string,
  driverName: string,
  vehicleNummerplaat: string
) {
  const doc = generateRittenstaat(company, rides, dienstnummer, driverName, vehicleNummerplaat);
  doc.save(`rittenstaat_${dienstnummer}_${format(new Date(), 'yyyyMMdd')}.pdf`);
}
