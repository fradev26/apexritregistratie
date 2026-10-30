export interface DriverConfig {
  bestuurderspasnummer: string;
  nummerplaat: string;
  kboNummer: string;
  bedrijfsnaam: string;
  chauffeurNaam: string;
  // Database IDs for saving rides
  driverId: string;
  vehicleId: string;
  companyId: string;
  // Whether driver has an active vehicle assignment
  hasVehicleAssignment: boolean;
  // Whether company has active API credentials configured
  hasApiConnection: boolean;
}

export interface ActiveTrip {
  ritnummer: string;
  startTime: string;
  startLocation: {
    latitude: number;
    longitude: number;
  };
  // Database ride ID for updating
  rideId?: string;
}

/** Ritactie die via start_ride / complete_ride (outbox) loopt. ts = gebeurtenistijdstip. */
export type RideActionInput =
  | { kind: 'start'; rideId: string; ts: string; lat: number; lng: number }
  | {
      kind: 'complete'; rideId: string; ts: string; lat: number; lng: number;
      afstandKm: number; prijsEur: number; betaalwijze: string;
      contractnummer?: string | null; contractant?: string | null;
    };

/** Offline wachtrij-item: enkel ritacties, gesynchroniseerd op tijdstip. */
export interface PendingRideAction {
  id: string;
  action: RideActionInput;
  timestamp: string;
  retryCount: number;
  /** 'failed' = door de server geweigerd; blijft bewaard tot de manager het oplost. */
  status?: 'pending' | 'failed';
  errorCode?: string;
  errorMessage?: string;
  reportedAt?: string;
}

/** @deprecated alias */
export type PendingTrip = PendingRideAction;

export interface ChironResponse {
  success: boolean;
  /** Toestand van het outbox-bericht. */
  state?: 'pending' | 'sending' | 'sent' | 'sent_with_warnings' | 'needs_correction' | 'rejected'
    | 'failed_config' | 'expired' | 'sequence_error';
  code?: string;
  error?: string;
  warning?: string;
  /** Rit lokaal geregistreerd; verzending loopt via de wachtrij. */
  queued?: boolean;
  offline?: boolean;
  /** Rit-actie geweigerd door de server (gate/validatie) — rit niet gewijzigd. */
  blocked?: boolean;
  /** Rit was al afgesloten; afwijkende gegevens zijn als voorstel aan de manager doorgegeven. */
  alreadyCompleted?: boolean;
  permanent?: boolean;
  retryable?: boolean;
  errorCodes?: string[];
}
