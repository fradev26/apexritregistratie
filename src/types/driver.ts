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

export interface PendingTrip {
  id: string;
  type: 'vertrek' | 'aankomst';
  payload: ChironTaxiritRequest;
  timestamp: string;
  retryCount: number;
}

export interface ChironTaxiritRequest {
  status: 'vertrek' | 'aankomst';
  ritnummer: string;
  vertrektijdstip?: string;
  aankomsttijdstip?: string;
  vertrekpuntLengtegraad?: number;
  vertrekpuntBreedtegraad?: number;
  aankomstpuntLengtegraad?: number;
  aankomstpuntBreedtegraad?: number;
  /** rides.id — server haalt nummerplaat, pasnummer, KBO en naam zelf op. */
  rideId?: string;
  /** @deprecated genegeerd door de server (server-side opgehaald). */
  nummerplaatVoertuig?: string;
  /** @deprecated genegeerd door de server. */
  bestuurderspasnummer?: string;
  /** @deprecated genegeerd door de server. */
  kboNummerExploitant?: string;
  betaalwijze?: string;
  // Required for chiron-proxy to find company-specific API credentials
  companyId?: string;
  // Optional completion fields (used at aankomst, also for offline-sync where DB row may not exist)
  afstandKm?: number;
  kostprijsEur?: number;
  contractnummer?: string;
  contractant?: string;
  subregistratie?: string;
}

export interface ChironResponse {
  success: boolean;
  /** Toestand volgens de officiële foutenlijst (of failed_* bij HTTP-/configuratiefout). */
  state?: 'sent' | 'sent_with_warnings' | 'needs_correction' | 'rejected' | 'sequence_error'
    | 'failed_config' | 'failed_transient' | 'failed_bug';
  code?: string;
  error?: string;
  /** Melding bij sent_with_warnings (rit geldt als verzonden). */
  warning?: string;
  /** True bij rejected / needs_correction: zelfde bericht opnieuw sturen heeft geen zin. */
  permanent?: boolean;
  /** True bij tijdelijke fout: later opnieuw proberen. */
  retryable?: boolean;
  errorCodes?: string[];
  data?: unknown;
}
