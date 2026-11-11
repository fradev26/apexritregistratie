import { PRICING_TIERS } from '@/config/pricing';

export const startupPackages = [
  { name: 'Vergunningsdossier', price: 495, recommended: false, features: [
    'Intakegesprek over je situatie en planning',
    'Checklist op maat voor jouw onderneming en voertuig',
    'Controle van al je documenten vóór indiening',
    'Voertuigcontrole: nummerplaat, keuring, COC, verzekering, ecoscore',
    'Samen je aanvraag klaarzetten in Centaurus, en opvolging bij de gemeente',
  ] },
  { name: 'Starterspakket', price: 595, recommended: true, features: [
    'Alles van het Vergunningsdossier',
    'APEX Tracker ingesteld als bewijs van dienststaat en vervoerbewijs',
    'Chiron-koppeling klaar voor je eerste rit',
    '2 maanden APEX Tracker inbegrepen',
  ] },
];

export const startupPricing = { includedManagers: 1, includedVehicles: 1, extraVehicle: 75, extraManager: 50, startPaymentPercent: 50, readyPaymentPercent: 50 };

export const startupFaqs = [
  { question: 'Hoe lang duurt het om een taxivergunning te krijgen?', answer: 'De gemeente beslist binnen 45 dagen nadat alle documenten correct zijn ingediend. Hoe lang het verzamelen van je documenten duurt, hangt af van je situatie.' },
  { question: 'Heb ik een diploma bedrijfsbeheer nodig?', answer: 'Nee, dat attest is in Vlaanderen niet meer verplicht.' },
  { question: 'Moet ik zelf ook een bestuurderspas hebben?', answer: 'Ja, als je zelf rijdt. Elke chauffeur heeft een eigen bestuurderspas nodig.' },
  { question: 'Moet ik aangesloten zijn op Chiron?', answer: 'Ja. Als uitbater van een taxidienst moet je je ritgegevens doorsturen naar Chiron. APEX Tracker regelt die koppeling.' },
  { question: 'Wat kost APEX Tracker als ik met één wagen start?', answer: `€ ${PRICING_TIERS.starter.monthly.toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} per voertuig per maand excl. btw (zie prijzen).`, pricingLink: true },
  { question: 'Kan ik ook met Uber of Bolt rijden?', answer: 'Ja, maar ook dan heb je een Vlaamse vergunning en een bestuurderspas nodig, en moet je voertuig gekoppeld zijn aan Chiron.' },
];