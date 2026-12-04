import { supabase } from '@/integrations/supabase/client';
import { mapboxReverse } from '@/lib/mapsClient';
import type { CompanyDocumentInfo, RideForDocument, ShiftForDocument } from '@/lib/rideDocuments';

type ArchiveRow = {
  id: string;
  ritnummer: string;
  vertrek_payload: any;
  aankomst_payload: any;
  vertrek_sent_at: string | null;
  aankomst_sent_at: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
};

const numberOrNull = (value: unknown) => {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''));
  return Number.isFinite(parsed) ? parsed : null;
};

export async function loadCompanyDocumentInfo(companyId: string): Promise<CompanyDocumentInfo | null> {
  const [{ data: company }, { data: billing }] = await Promise.all([
    supabase.from('companies').select('name,kbo_number,btw_number,contact_email,contact_phone,exploitatievergunning_nummer,vat_rate_passenger,complaint_authority,complaint_phone,licensing_municipality,licensing_municipality_phone,complaint_intermediary,billing_address_line1,billing_address_line2,billing_postal_code,billing_city').eq('id', companyId).maybeSingle(),
    supabase.from('company_billing_details').select('vat_number,address_line1,address_line2,postal_code,city,billing_email').eq('company_id', companyId).maybeSingle(),
  ]);
  if (!company) return null;
  return {
    ...company,
    btw_number: billing?.vat_number || company.btw_number,
    contact_email: company.contact_email || billing?.billing_email,
    address_line1: billing?.address_line1 || company.billing_address_line1,
    address_line2: billing?.address_line2 || company.billing_address_line2,
    postal_code: billing?.postal_code || company.billing_postal_code,
    city: billing?.city || company.billing_city,
    vat_rate_passenger: Number(company.vat_rate_passenger ?? 6),
  };
}

/**
 * Dienst (kilometerstand) die de ritten van een rittenstaat omvat: de laatste dienst van die chauffeur
 * die vóór de eerste rit begon. Ontbreekt die, dan blijft de kilometerstand leeg op het document.
 */
export async function loadShiftForRides(driverId: string | null | undefined, firstStart: string | null | undefined): Promise<ShiftForDocument | null> {
  if (!driverId || !firstStart) return null;
  const { data } = await supabase
    .from('driver_shifts')
    .select('started_at,ended_at,start_odometer_km,end_odometer_km')
    .eq('driver_id', driverId)
    .lte('started_at', firstStart)
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  // Dienst die al afgesloten was vóór de eerste rit hoort niet bij deze rittenstaat.
  if (data.ended_at && new Date(data.ended_at).getTime() < new Date(firstStart).getTime()) return null;
  return data;
}

async function reverseMissing(lng: number | null, lat: number | null) {
  if (lng == null || lat == null) return null;
  try { return (await mapboxReverse(lng, lat)).address || null; } catch { return null; }
}

export async function enrichLiveRideAddresses<T extends { id: string; pickup_address?: string | null; dropoff_address?: string | null; start_lng?: number | null; start_lat?: number | null; end_lng?: number | null; end_lat?: number | null }>(ride: T): Promise<T> {
  const pickup = ride.pickup_address || await reverseMissing(ride.start_lng ?? null, ride.start_lat ?? null);
  const dropoff = ride.dropoff_address || await reverseMissing(ride.end_lng ?? null, ride.end_lat ?? null);
  if (pickup !== ride.pickup_address || dropoff !== ride.dropoff_address) {
    await supabase.from('rides').update({ pickup_address: pickup, dropoff_address: dropoff }).eq('id', ride.id);
  }
  return { ...ride, pickup_address: pickup, dropoff_address: dropoff };
}

export async function mapArchivedTestRides(rows: ArchiveRow[], companyId: string): Promise<RideForDocument[]> {
  const passNumbers = [...new Set(rows.flatMap((row) => {
    const vp = row.vertrek_payload?.rit ?? {};
    const ap = row.aankomst_payload?.rit ?? {};
    return [vp?.uitvoerder?.bestuurderspasnummer ?? ap?.uitvoerder?.bestuurderspasnummer].filter(Boolean);
  }))];
  const { data: drivers } = passNumbers.length
    ? await supabase.from('drivers').select('name,first_name,last_name,internal_number,bestuurderspasnummer').eq('company_id', companyId).in('bestuurderspasnummer', passNumbers)
    : { data: [] };
  const driverByPass = new Map((drivers ?? []).map((driver) => [driver.bestuurderspasnummer, driver]));

  return Promise.all(rows.map(async (row) => {
    const vp = row.vertrek_payload?.rit ?? {};
    const ap = row.aankomst_payload?.rit ?? {};
    const startLat = numberOrNull(vp?.vertrekpunt?.breedtegraad);
    const startLng = numberOrNull(vp?.vertrekpunt?.lengtegraad);
    const endLat = numberOrNull(ap?.aankomstpunt?.breedtegraad);
    const endLng = numberOrNull(ap?.aankomstpunt?.lengtegraad);
    const pickup = row.pickup_address || await reverseMissing(startLng, startLat);
    const dropoff = row.dropoff_address || await reverseMissing(endLng, endLat);
    if (pickup !== row.pickup_address || dropoff !== row.dropoff_address) {
      await supabase.rpc('cache_chiron_test_ride_addresses', { _archive_id: row.id, _pickup_address: pickup, _dropoff_address: dropoff });
    }
    const pass = vp?.uitvoerder?.bestuurderspasnummer ?? ap?.uitvoerder?.bestuurderspasnummer ?? null;
    const driver = driverByPass.get(pass);
    return {
      ritnummer: row.ritnummer,
      customer_name: null,
      pickup_address: pickup,
      dropoff_address: dropoff,
      assigned_at: null,
      start_time: vp?.vertrektijdstip ?? row.vertrek_sent_at,
      end_time: ap?.aankomsttijdstip ?? row.aankomst_sent_at,
      start_lat: startLat, start_lng: startLng, end_lat: endLat, end_lng: endLng,
      driver_name: driver?.name ?? pass ?? '-',
      driver_first_name: driver?.first_name,
      driver_last_name: driver?.last_name,
      driver_internal_number: driver?.internal_number,
      vehicle_nummerplaat: vp?.voertuig?.nummerplaat ?? ap?.voertuig?.nummerplaat ?? '-',
      bestuurderspasnummer: pass,
      afstand_km: numberOrNull(ap?.afstand?.waarde),
      price_eur: numberOrNull(ap?.kostprijs?.waarde),
      payment_method: null,
      ride_status: 'completed',
    };
  }));
}