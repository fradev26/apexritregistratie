// Juridische documenten — NL/EN/FR.
// Bewaartermijnen waar juridisch advies nodig is, staan expliciet als zodanig gemarkeerd.
import { startupPricing } from '@/data/taxiStartup';

export type LegalLang = 'nl' | 'en' | 'fr';

export interface LegalTable {
  kind: 'table';
  head: string[];
  rows: string[][];
}

export interface LegalList {
  kind: 'list';
  items: string[];
}

export interface LegalParagraph {
  kind: 'p';
  text: string;
}

export type LegalBlock = LegalParagraph | LegalList | LegalTable;

export interface LegalSection {
  h: string;
  blocks: LegalBlock[];
}

export interface LegalDoc {
  title: string;
  versionDate?: string;
  sections: LegalSection[];
}

export const LEGAL_VERSION_DATE = '1 oktober 2026';

const CONTROLLER: Record<LegalLang, string[]> = {
  nl: ['Frades BV (APEX Tracker)', 'Kapelstraat 38, 8880 Sint-Eloois-Winkel, België', 'KBO-nummer: 1022.876.282', 'E-mail: info@apextracker.be'],
  en: ['Frades BV (APEX Tracker)', 'Kapelstraat 38, 8880 Sint-Eloois-Winkel, Belgium', 'KBO number: 1022.876.282', 'Email: info@apextracker.be'],
  fr: ['Frades BV (APEX Tracker)', 'Kapelstraat 38, 8880 Sint-Eloois-Winkel, Belgique', 'Numéro KBO : 1022.876.282', 'E-mail : info@apextracker.be'],
};

const SUBPROCESSORS_HEAD: Record<LegalLang, string[]> = {
  nl: ['Subverwerker', 'Dienst', 'Regio'],
  en: ['Sub-processor', 'Service', 'Region'],
  fr: ['Sous-traitant', 'Service', 'Région'],
};

const SUBPROCESSORS: string[][] = [
  ['Lovable Cloud (Supabase)', 'Hosting, database, authentication', 'EU'],
  ['Resend', 'Transactionele e-mails', 'EU'],
  ['Stripe Payments Europe', 'Betalingsverwerking', 'EU (Ierland)'],
  ['Billit', 'E-facturatie / Peppol', 'EU (België)'],
  ['Mapbox', 'Adreszoeking en routeberekening', 'VS — passende waarborgen'],
  ['Lovable AI Gateway', 'Ondersteuningsassistent', 'EU'],
  ['Chiron (Vlaamse Overheid)', 'Wettelijke ritregistratie', 'België'],
  ['Apple Push Notification service (Apple Distribution International)', 'Pushmeldingen naar de iOS-app', 'EU (Ierland)'],
];

const IOS_NOTE: Record<LegalLang, string> = {
  nl: 'iOS-app APEX Driver: de app gebruikt de locatie, ook op de achtergrond, uitsluitend tijdens een lopende rit. Voor pushmeldingen bewaren wij een push-token en een apparaat-ID, gekoppeld aan de chauffeur. Face ID wordt volledig op het toestel afgehandeld; APEX ontvangt geen biometrische gegevens.',
  en: 'iOS app APEX Driver: the app uses location, including in the background, only during an ongoing trip. For push notifications we store a push token and a device ID linked to the driver. Face ID is handled entirely on the device; APEX receives no biometric data.',
  fr: 'Application iOS APEX Driver : l\u2019application utilise la localisation, y compris en arrière-plan, uniquement pendant une course en cours. Pour les notifications push, nous conservons un jeton push et un identifiant d\u2019appareil liés au chauffeur. Face ID est entièrement géré sur l\u2019appareil ; APEX ne reçoit aucune donnée biométrique.',
};

const GPS_NOTE: Record<LegalLang, string> = {
  nl: 'Tijdens een actieve rit wordt de positie van de chauffeur continu (elke paar seconden) via GPS vastgelegd. Deze registratie is nodig voor de wettelijk verplichte ritregistratie en stopt zodra de rit wordt afgerond. De app registreert geen locatie buiten actieve ritten.',
  en: 'During an active trip, the driver\u2019s position is recorded continuously (every few seconds) via GPS. This recording is required for the mandatory trip registration and stops as soon as the trip is completed. The app does not record location outside active trips.',
  fr: 'Pendant une course active, la position du chauffeur est enregistrée en continu (toutes les quelques secondes) par GPS. Cet enregistrement est nécessaire à l\u2019inscription légale des courses et s\u2019arrête dès que la course est terminée. L\u2019application n\u2019enregistre pas la localisation en dehors des courses actives.',
};

const DATA_CATEGORIES: string[][] = [
  ['Bedrijfsgegevens', 'Naam, adres, KBO- en BTW-nummer, contactgegevens', 'Identificatie van de klant, contract, facturatie', 'Uitvoering overeenkomst'],
  ['Accountgegevens', 'Naam, e-mailadres, rol', 'Toegang tot het platform', 'Uitvoering overeenkomst'],
  ['Chauffeursgegevens', 'Naam, contactgegevens, bestuurderspasnummer, documenten (rijbewijs, identiteitsbewijs, bestuurderspas)', 'Beheer personeel en wettelijke registratie', 'Wettelijke verplichting / uitvoering overeenkomst'],
  ['Voertuiggegevens', 'Nummerplaat, merk, model, voertuigdocumenten', 'Vlootbeheer en wettelijke registratie', 'Wettelijke verplichting'],
  ['Ritgegevens', 'Ritnummer, tijdstippen, adressen, GPS-coördinaten, afstand, prijs, betaalwijze', 'Wettelijk verplichte ritregistratie (Chiron)', 'Wettelijke verplichting'],
  ['Facturatiegegevens', 'Facturen, betaalstatus, SEPA-machtiging', 'Facturatie', 'Uitvoering overeenkomst / wettelijke verplichting'],
  ['Technische gegevens', 'IP-adres, sessie-informatie, foutlogboeken', 'Beveiliging en werking van het platform', 'Gerechtvaardigd belang'],
  ['Ondersteuningschat', 'Berichten in de onboarding-chat', 'Ondersteuning van gebruikers', 'Gerechtvaardigd belang'],
];

const DATA_HEADS: Record<LegalLang, string[]> = {
  nl: ['Categorie', 'Gegevens', 'Doel', 'Rechtsgrond'],
  en: ['Category', 'Data', 'Purpose', 'Legal basis'],
  fr: ['Catégorie', 'Données', 'Finalité', 'Base légale'],
};

const RETENTION_HEADS: Record<LegalLang, string[]> = {
  nl: ['Gegevenstype', 'Bewaartermijn'],
  en: ['Data type', 'Retention period'],
  fr: ['Type de données', 'Durée de conservation'],
};

const retentionRows = (lang: LegalLang): string[][] => {
  const rows: Record<LegalLang, string[][]> = {
    nl: [
      ['Rit- en Chiron-registratiegegevens', '7 jaar; daarna automatisch en veilig verwijderd (GPS-coördinaten en adressen: 1 jaar)'],
      ['Facturatiegegevens', '7 jaar (fiscale bewaarplicht)'],
      ['Accountgegevens', 'Tot 30 dagen na beëindiging van de overeenkomst; gegevens met een wettelijke bewaarplicht 7 jaar'],
      ['Ondersteuningschat', '7 jaar'],
      ['Logbestanden', '7 jaar; daarna automatisch en veilig verwijderd'],
    ],
    en: [
      ['Trip and Chiron registration data', '7 years; then automatically and securely deleted (GPS coordinates and addresses: 1 year)'],
      ['Billing data', '7 years (statutory tax retention)'],
      ['Account data', 'Until 30 days after termination of the agreement; data subject to statutory retention requirements: 7 years'],
      ['Support chat', '7 years'],
      ['Log files', '7 years; then automatically and securely deleted'],
    ],
    fr: [
      ['Données de courses et d’enregistrement Chiron', '7 ans ; puis suppression automatique et sécurisée (coordonnées GPS et adresses : 1 an)'],
      ['Données de facturation', '7 ans (obligation fiscale de conservation)'],
      ['Données de compte', 'Jusqu’à 30 jours après la fin du contrat ; données soumises à une obligation légale de conservation : 7 ans'],
      ['Chat d’assistance', '7 ans'],
      ['Fichiers journaux', '7 ans ; puis suppression automatique et sécurisée'],
    ],
  };
  return rows[lang];
};

// ---------- PRIVACYBELEID ----------

export const privacyDoc: Record<LegalLang, LegalDoc> = {
  nl: {
    title: 'Privacybeleid',
    versionDate: '1 december 2026',
    sections: [
      { h: "Google Ads-conversiemeting", blocks: [{ kind: 'p', text: "Frades BV is verwerkingsverantwoordelijke voor Google Ads-conversiemeting. De Google Ads-tag laadt altijd op onze website (Google Consent Mode v2). Zonder uw toestemming worden geen advertentiecookies geplaatst en ontvangt Google alleen cookieloze signalen (o.a. tijdstempel, user agent, uw toestemmingsstatus en het conversie-event), die Google gebruikt voor geaggregeerde en gemodelleerde conversiemeting. Volledige meting met cookies gebeurt pas na uw toestemming (art. 6.1.a AVG); dan verwerken wij ook klik-ID gclid, utm-campagnegegevens, tijdstip van registratie en conversiegebeurtenissen (registratie, demo-aanvraag, verstuurd contactformulier en start van een betaald abonnement, met abonnements-ID en maandbedrag). Ontvanger is Google Ireland Limited, met mogelijke doorgifte naar de VS onder het EU-US Data Privacy Framework. Geen remarketing, gepersonaliseerde advertenties of doorgifte van e-mail of telefoonnummer. First-party advertentiecookies en lokale herkomstgegevens: 90 dagen; account-herkomstvelden: zolang de klantrelatie loopt, of tot intrekking. U kunt toestemming altijd intrekken via “Cookie-instellingen” onderaan elke pagina. Daarna ontvangt Google alleen nog cookieloze signalen en verwijderen wij Google-cookies en lokale herkomst; vraag verwijdering van reeds opgeslagen account-herkomst via info@apextracker.be. Uw toestemmingskeuze, tijdstip, taal en kennisgevingsversie worden lokaal bewaard als bewijs, met behoud van eerdere aanvaarding bij intrekking." }] },
      { h: 'Contact via WhatsApp', blocks: [{ kind: 'p', text: 'Klantcontact verloopt via WhatsApp (+32 495 81 60 07). Wanneer u ons een WhatsApp-bericht stuurt, verwerken wij uw telefoonnummer, uw profielnaam en de inhoud van het gesprek om uw vraag te beantwoorden (rechtsgrond: precontractuele maatregelen of uitvoering van de overeenkomst). WhatsApp wordt aangeboden door WhatsApp Ireland Limited (Meta); voor de verwerking door WhatsApp zelf geldt ook het privacybeleid van WhatsApp. Gesprekken die niet tot een klantrelatie leiden, verwijderen wij uiterlijk 12 maanden na het laatste bericht. Wilt u WhatsApp niet gebruiken, dan kunt u ons schrijven op info@apextracker.be.' }] },
      { h: '1. Verwerkingsverantwoordelijke', blocks: [{ kind: 'list', items: CONTROLLER.nl }] },
      {
        h: '2. Toepassingsgebied',
        blocks: [
          { kind: 'p', text: 'Dit beleid geldt voor het gebruik van APEX Tracker door taxibedrijven en hun medewerkers en chauffeurs. Voor ritten- en chauffeursgegevens treedt Frades BV op als verwerker in opdracht van het taxibedrijf.' },
        ],
      },
      {
        h: '3. Welke gegevens verzamelen wij',
        blocks: [
          { kind: 'p', text: 'Een overzicht per categorie, met doel en rechtsgrond, staat in het verwerkingsregister in de verwerkersovereenkomst. In het kort:' },
          {
            kind: 'list',
            items: [
              'Bedrijfsgegevens (naam, KBO- en BTW-nummer, contactgegevens)',
              'Accountgegevens (naam, e-mailadres, rol)',
              'Chauffeursgegevens (naam, pasnummer, documenten)',
              'Voertuiggegevens (nummerplaat, documenten)',
              'Ritgegevens (ritnummer, tijdstippen, adressen, GPS-coördinaten, afstand, prijs)',
              'Facturatiegegevens en technische gegevens',
            ],
          },
          { kind: 'p', text: GPS_NOTE.nl },
          { kind: 'p', text: IOS_NOTE.nl },
        ],
      },
      {
        h: '4. Delen van gegevens en subverwerkers',
        blocks: [
          { kind: 'table', head: SUBPROCESSORS_HEAD.nl, rows: SUBPROCESSORS },
          { kind: 'p', text: 'Wij verkopen geen gegevens en gebruiken deze niet voor ongewenste marketing. Bij doorgifte buiten de EER worden passende waarborgen getroffen (standaardcontractbepalingen).' },
        ],
      },
      {
        h: '5. Bewaartermijnen',
        blocks: [
          { kind: 'table', head: RETENTION_HEADS.nl, rows: retentionRows('nl') },
        ],
      },
      {
        h: '6. Beveiliging',
        blocks: [
          {
            kind: 'list',
            items: [
              'Versleuteling in transit (TLS) en in rust (AES-256)',
              'Toegangscontrole per rol en per bedrijf (scheiding van gegevens tussen bedrijven)',
              'Automatische sessie-afsluiting',
              'Versleutelde opslag van API-sleutels',
              'Monitoring en logging van toegang',
            ],
          },
        ],
      },
      {
        h: '7. Uw rechten',
        blocks: [
          { kind: 'p', text: 'Inzage, rectificatie, verwijdering, beperking, overdraagbaarheid en bezwaar. Verzoeken stuurt u naar info@apextracker.be. Wij werken uw verzoek binnen 30 dagen af of geven aan waarom en wanneer dat niet kan. U kunt ook een klacht indienen bij de Gegevensbeschermingsautoriteit (www.gegevensbeschermingsautoriteit.be).' },
        ],
      },
      {
        h: '8. Wijzigingen',
        blocks: [
          { kind: 'p', text: 'Versiedatum van dit document: ' + '27 oktober 2026' + '. Materiële wijzigingen worden minimaal 30 dagen vooraf aangekondigd via e-mail of het platform.' },
        ],
      },
    ],
  },
  en: {
    title: 'Privacy Policy',
    versionDate: '1 December 2026',
    sections: [
      { h: "Google Ads conversion measurement", blocks: [{ kind: 'p', text: "Frades BV is the controller for Google Ads conversion measurement. The Google Ads tag always loads on our website (Google Consent Mode v2). Without your consent no advertising cookies are set and Google only receives cookieless signals (including timestamp, user agent, your consent status and the conversion event), which Google uses for aggregated and modelled conversion measurement. Full measurement with cookies only happens after your consent (GDPR article 6(1)(a)); we then also process gclid click ID, utm campaign data, registration time and conversion events (registration, demo request, contact submission and start of a paid subscription, with subscription ID and monthly amount). The recipient is Google Ireland Limited, with possible transfers to the US under the EU-US Data Privacy Framework. No remarketing, personalized advertising or sharing of email addresses or phone numbers. First-party advertising cookies and local attribution: 90 days; account attribution: for the customer relationship or until withdrawal. Withdraw at any time using “Cookie settings” at the bottom of each page. Google then only receives cookieless signals, and Google cookies and local attribution are removed; request removal of existing account attribution at info@apextracker.be. Your choice, time, language and notice version are stored locally as consent evidence, preserving earlier acceptance after withdrawal." }] },
      { h: 'Contact via WhatsApp', blocks: [{ kind: 'p', text: 'Customer contact runs via WhatsApp (+32 495 81 60 07). When you send us a WhatsApp message, we process your phone number, your profile name and the content of the conversation to answer your question (legal basis: pre-contractual measures or performance of the contract). WhatsApp is provided by WhatsApp Ireland Limited (Meta); WhatsApp\u2019s own privacy policy also applies to its processing. Conversations that do not lead to a customer relationship are deleted no later than 12 months after the last message. If you prefer not to use WhatsApp, you can write to info@apextracker.be.' }] },
      { h: '1. Data controller', blocks: [{ kind: 'list', items: CONTROLLER.en }] },
      {
        h: '2. Scope',
        blocks: [
          { kind: 'p', text: 'This policy applies to the use of APEX Tracker by taxi companies and their staff and drivers. For trip and driver data, Frades BV acts as processor on behalf of the taxi company.' },
        ],
      },
      {
        h: '3. Data we collect',
        blocks: [
          { kind: 'p', text: 'An overview per category, with purpose and legal basis, is in the processing register in the data processing agreement. In short:' },
          {
            kind: 'list',
            items: [
              'Company data (name, KBO and VAT numbers, contact details)',
              'Account data (name, email address, role)',
              'Driver data (name, pass number, documents)',
              'Vehicle data (licence plate, documents)',
              'Trip data (trip number, times, addresses, GPS coordinates, distance, price)',
              'Billing data and technical data',
            ],
          },
          { kind: 'p', text: GPS_NOTE.en },
          { kind: 'p', text: IOS_NOTE.en },
        ],
      },
      {
        h: '4. Data sharing and sub-processors',
        blocks: [
          { kind: 'table', head: SUBPROCESSORS_HEAD.en, rows: SUBPROCESSORS },
          { kind: 'p', text: 'We do not sell data and do not use it for unwanted marketing. For transfers outside the EEA, appropriate safeguards apply (standard contractual clauses).' },
        ],
      },
      {
        h: '5. Retention periods',
        blocks: [{ kind: 'table', head: RETENTION_HEADS.en, rows: retentionRows('en') }],
      },
      {
        h: '6. Security',
        blocks: [
          {
            kind: 'list',
            items: [
              'Encryption in transit (TLS) and at rest (AES-256)',
              'Role-based and company-based access control (data separation between companies)',
              'Automatic session timeout',
              'Encrypted storage of API keys',
              'Monitoring and access logging',
            ],
          },
        ],
      },
      {
        h: '7. Your rights',
        blocks: [
          { kind: 'p', text: 'Access, rectification, erasure, restriction, portability and objection. Send requests to info@apextracker.be. We handle requests within 30 days or explain why and when we cannot. You may also lodge a complaint with the Data Protection Authority (www.gegevensbeschermingsautoriteit.be).' },
        ],
      },
      {
        h: '8. Changes',
        blocks: [
          { kind: 'p', text: 'Version date of this document: ' + '27 October 2026' + '. Material changes are announced at least 30 days in advance by email or in the platform.' },
        ],
      },
    ],
  },
  fr: {
    title: 'Politique de confidentialité',
    versionDate: '1 décembre 2026',
    sections: [
      { h: "Mesure des conversions Google Ads", blocks: [{ kind: 'p', text: "Frades BV est responsable de la mesure des conversions Google Ads. La balise Google Ads se charge toujours sur notre site (Google Consent Mode v2). Sans votre consentement, aucun cookie publicitaire n’est déposé et Google ne reçoit que des signaux sans cookies (notamment horodatage, user agent, votre statut de consentement et l’événement de conversion), que Google utilise pour une mesure des conversions agrégée et modélisée. La mesure complète avec cookies n’a lieu qu’après votre consentement (art. 6.1.a RGPD) ; nous traitons alors aussi le clic gclid, les données de campagne utm, la date d’inscription et les événements de conversion (inscription, demande de démo, envoi du formulaire de contact et début d’un abonnement payant, avec l’ID d’abonnement et le montant mensuel). Le destinataire est Google Ireland Limited ; un transfert vers les États-Unis est possible sous le EU-US Data Privacy Framework. Aucun remarketing, publicité personnalisée ni partage d’adresse e-mail ou de téléphone. Cookies publicitaires first-party et attribution locale : 90 jours ; attribution du compte : pendant la relation client ou jusqu’au retrait. Vous pouvez retirer votre consentement via « Paramètres des cookies » en bas de chaque page. Google ne reçoit alors plus que des signaux sans cookies, et les cookies Google et l’attribution locale sont supprimés ; demandez la suppression de l’attribution du compte à info@apextracker.be. Votre choix, sa date, la langue et la version de la notice sont conservés localement comme preuve, en préservant l’acceptation antérieure après retrait." }] },
      { h: 'Contact via WhatsApp', blocks: [{ kind: 'p', text: 'Le contact client se fait via WhatsApp (+32 495 81 60 07). Lorsque vous nous envoyez un message WhatsApp, nous traitons votre numéro de téléphone, votre nom de profil et le contenu de la conversation afin de répondre à votre question (base légale : mesures précontractuelles ou exécution du contrat). WhatsApp est fourni par WhatsApp Ireland Limited (Meta) ; la politique de confidentialité de WhatsApp s\u2019applique également à son propre traitement. Les conversations qui ne débouchent pas sur une relation client sont supprimées au plus tard 12 mois après le dernier message. Si vous préférez ne pas utiliser WhatsApp, vous pouvez nous écrire à info@apextracker.be.' }] },
      { h: '1. Responsable du traitement', blocks: [{ kind: 'list', items: CONTROLLER.fr }] },
      {
        h: '2. Champ d\u2019application',
        blocks: [
          { kind: 'p', text: 'Cette politique s\u2019applique à l\u2019utilisation d\u2019APEX Tracker par les entreprises de taxi et leur personnel et chauffeurs. Pour les données de courses et de chauffeurs, Frades BV agit comme sous-traitant pour le compte de l\u2019entreprise de taxi.' },
        ],
      },
      {
        h: '3. Données collectées',
        blocks: [
          { kind: 'p', text: 'Un aperçu par catégorie, avec finalité et base légale, figure dans le registre des traitements de l\u2019accord de sous-traitance. En bref :' },
          {
            kind: 'list',
            items: [
              'Données de l\u2019entreprise (nom, numéros KBO et TVA, coordonnées)',
              'Données de compte (nom, adresse e-mail, rôle)',
              'Données des chauffeurs (nom, numéro de passe, documents)',
              'Données des véhicules (plaque d\u2019immatriculation, documents)',
              'Données de course (numéro, horaires, adresses, coordonnées GPS, distance, prix)',
              'Données de facturation et données techniques',
            ],
          },
          { kind: 'p', text: GPS_NOTE.fr },
          { kind: 'p', text: IOS_NOTE.fr },
        ],
      },
      {
        h: '4. Partage des données et sous-traitants',
        blocks: [
          { kind: 'table', head: SUBPROCESSORS_HEAD.fr, rows: SUBPROCESSORS },
          { kind: 'p', text: 'Nous ne vendons pas de données et ne les utilisons pas pour du marketing non sollicité. Tout transfert hors de l\u2019EEE est couvert par des garanties appropriées (clauses contractuelles types).' },
        ],
      },
      {
        h: '5. Durées de conservation',
        blocks: [{ kind: 'table', head: RETENTION_HEADS.fr, rows: retentionRows('fr') }],
      },
      {
        h: '6. Sécurité',
        blocks: [
          {
            kind: 'list',
            items: [
              'Chiffrement en transit (TLS) et au repos (AES-256)',
              'Contrôle d\u2019accès par rôle et par entreprise (séparation des données entre entreprises)',
              'Déconnexion automatique de session',
              'Stockage chiffré des clés API',
              'Surveillance et journalisation des accès',
            ],
          },
        ],
      },
      {
        h: '7. Vos droits',
        blocks: [
          { kind: 'p', text: 'Accès, rectification, effacement, limitation, portabilité et opposition. Adressez vos demandes à info@apextracker.be. Nous y répondons dans les 30 jours ou expliquons pourquoi et quand nous ne le pouvons pas. Vous pouvez également introduire une réclamation auprès de l\u2019Autorité de protection des données (www.gegevensbeschermingsautoriteit.be).' },
        ],
      },
      {
        h: '8. Modifications',
        blocks: [
          { kind: 'p', text: 'Date de version de ce document : ' + '27 octobre 2026' + '. Les modifications importantes sont annoncées au moins 30 jours à l\u2019avance par e-mail ou dans la plateforme.' },
        ],
      },
    ],
  },
};

// ---------- VERWERKERSOVEREENKOMST (DPA) ----------

export const dpaDoc: Record<LegalLang, LegalDoc> = {
  nl: {
    title: 'Verwerkersovereenkomst (DPA)',
    sections: [
      { h: '1. Partijen', blocks: [{ kind: 'list', items: CONTROLLER.nl }, { kind: 'p', text: 'verder "APEX Tracker" — en de taxibedrijf dat een abonnement afsluit, verder "de Klant" of verwerkingsverantwoordelijke.' }] },
      {
        h: '2. Voorwerp van de verwerking',
        blocks: [
          { kind: 'p', text: 'APEX Tracker verwerkt persoonsgegevens uitsluitend om de afgesproken diensten te leveren: automatische ritregistratie en synchronisatie met het Chiron-platform, beheer van voertuigen en personeel, en facturatie van het abonnement.' },
          {
            kind: 'list',
            items: [
              'Betrokkenen: chauffeurs, managers en contactpersonen van de Klant',
              'Categorieën gegevens: zie het verwerkingsregister hieronder',
            ],
          },
        ],
      },
      {
        h: '3. Verplichtingen van de verwerker',
        blocks: [
          {
            kind: 'list',
            items: [
              'Verwerking uitsluitend op basis van gedocumenteerde instructies van de Klant',
              'Passende technische en organisatorische beveiligingsmaatregelen',
              'Vertrouwelijkheid van medewerkers met toegang',
              'Geen nieuwe subverwerkers zonder voorafgaande kennisgeving; de Klant kan bezwaar maken',
              'Bijstand bij verzoeken van betrokkenen en bij gegevensbeschermingseffectbeoordelingen',
              'Wissen of terugbezorgen van gegevens na beëindiging, naar keuze van de Klant',
            ],
          },
        ],
      },
      {
        h: '4. Subverwerkers',
        blocks: [
          { kind: 'table', head: SUBPROCESSORS_HEAD.nl, rows: SUBPROCESSORS },
          { kind: 'p', text: 'Wijzigingen in deze lijst worden minimaal 30 dagen vooraf aangekondigd.' },
        ],
      },
      {
        h: '5. Verwerkingsregister',
        blocks: [
          { kind: 'table', head: DATA_HEADS.nl, rows: DATA_CATEGORIES },
          { kind: 'p', text: 'Doorgifte buiten de EER gebeurt alleen met passende waarborgen (standaardcontractbepalingen), zoals bij Mapbox.' },
        ],
      },
      {
        h: '6. Bewaartermijnen',
        blocks: [{ kind: 'table', head: RETENTION_HEADS.nl, rows: retentionRows('nl') }],
      },
      {
        h: '7. Beveiligingsmaatregelen',
        blocks: [
          {
            kind: 'list',
            items: [
              'Encryptie in transit (TLS) en in rust (AES-256)',
              'Rol- en bedrijfsgerichte toegangscontrole; strikte scheiding van gegevens tussen bedrijven',
              'Versleutelde opslag van Chiron-API-sleutels',
              'Onveranderlijke logboeken van Chiron-verzendingen',
              'Back-ups en herstelprocedures',
            ],
          },
        ],
      },
      {
        h: '8. Datalekken',
        blocks: [
          { kind: 'p', text: 'Bij een datalek informeert APEX Tracker de Klant zonder onredelijke vertraging na ontdekking, met de informatie die nodig is voor een melding aan de toezichthouder.' },
        ],
      },
      { h: '9. Toepasselijk recht', blocks: [{ kind: 'p', text: 'Op deze overeenkomst is Belgisch recht van toepassing. Versiedatum: ' + LEGAL_VERSION_DATE + '.' }] },
    ],
  },
  en: {
    title: 'Data Processing Agreement (DPA)',
    sections: [
      { h: '1. Parties', blocks: [{ kind: 'list', items: CONTROLLER.en }, { kind: 'p', text: 'hereinafter "APEX Tracker" — and the taxi company subscribing to the service, hereinafter "the Customer" or controller.' }] },
      {
        h: '2. Subject of the processing',
        blocks: [
          { kind: 'p', text: 'APEX Tracker processes personal data solely to deliver the agreed services: automatic trip registration and synchronisation with the Chiron platform, vehicle and staff management, and subscription billing.' },
          {
            kind: 'list',
            items: [
              'Data subjects: drivers, managers and contact persons of the Customer',
              'Categories of data: see the processing register below',
            ],
          },
        ],
      },
      {
        h: '3. Processor obligations',
        blocks: [
          {
            kind: 'list',
            items: [
              'Processing solely on documented instructions from the Customer',
              'Appropriate technical and organisational security measures',
              'Confidentiality of staff with access',
              'No new sub-processors without prior notice; the Customer may object',
              'Assistance with data-subject requests and data protection impact assessments',
              'Deletion or return of data after termination, at the Customer\u2019s choice',
            ],
          },
        ],
      },
      {
        h: '4. Sub-processors',
        blocks: [
          { kind: 'table', head: SUBPROCESSORS_HEAD.en, rows: SUBPROCESSORS },
          { kind: 'p', text: 'Changes to this list are announced at least 30 days in advance.' },
        ],
      },
      {
        h: '5. Processing register',
        blocks: [
          { kind: 'table', head: DATA_HEADS.en, rows: DATA_CATEGORIES },
          { kind: 'p', text: 'Transfers outside the EEA occur only with appropriate safeguards (standard contractual clauses), such as for Mapbox.' },
        ],
      },
      {
        h: '6. Retention periods',
        blocks: [{ kind: 'table', head: RETENTION_HEADS.en, rows: retentionRows('en') }],
      },
      {
        h: '7. Security measures',
        blocks: [
          {
            kind: 'list',
            items: [
              'Encryption in transit (TLS) and at rest (AES-256)',
              'Role- and company-scoped access control; strict separation of data between companies',
              'Encrypted storage of Chiron API keys',
              'Immutable logs of Chiron transmissions',
              'Backups and recovery procedures',
            ],
          },
        ],
      },
      {
        h: '8. Data breaches',
        blocks: [
          { kind: 'p', text: 'In case of a personal data breach, APEX Tracker notifies the Customer without undue delay after discovery, with the information needed to notify the supervisory authority.' },
        ],
      },
      { h: '9. Governing law', blocks: [{ kind: 'p', text: 'This agreement is governed by Belgian law. Version date: ' + LEGAL_VERSION_DATE + '.' }] },
    ],
  },
  fr: {
    title: 'Accord de sous-traitance (DPA)',
    sections: [
      { h: '1. Parties', blocks: [{ kind: 'list', items: CONTROLLER.fr }, { kind: 'p', text: 'ci-après « APEX Tracker » — et l\u2019entreprise de taxi qui souscrit au service, ci-après « le Client » ou responsable du traitement.' }] },
      {
        h: '2. Objet du traitement',
        blocks: [
          { kind: 'p', text: 'APEX Tracker ne traite les données à caractère personnel que pour fournir les services convenus : enregistrement automatique des courses et synchronisation avec la plateforme Chiron, gestion des véhicules et du personnel, et facturation de l\u2019abonnement.' },
          {
            kind: 'list',
            items: [
              'Personnes concernées : chauffeurs, gestionnaires et personnes de contact du Client',
              'Catégories de données : voir le registre des traitements ci-dessous',
            ],
          },
        ],
      },
      {
        h: '3. Obligations du sous-traitant',
        blocks: [
          {
            kind: 'list',
            items: [
              'Traitement uniquement sur la base d\u2019instructions documentées du Client',
              'Mesures de sécurité techniques et organisationnelles appropriées',
              'Confidentialité du personnel ayant accès',
              'Aucun nouveau sous-traitant sans information préalable ; le Client peut s\u2019y opposer',
              'Assistance pour les demandes des personnes concernées et les analyses d\u2019impact',
              'Effacement ou restitution des données après la fin du contrat, au choix du Client',
            ],
          },
        ],
      },
      {
        h: '4. Sous-traitants',
        blocks: [
          { kind: 'table', head: SUBPROCESSORS_HEAD.fr, rows: SUBPROCESSORS },
          { kind: 'p', text: 'Les modifications de cette liste sont annoncées au moins 30 jours à l\u2019avance.' },
        ],
      },
      {
        h: '5. Registre des traitements',
        blocks: [
          { kind: 'table', head: DATA_HEADS.fr, rows: DATA_CATEGORIES },
          { kind: 'p', text: 'Tout transfert hors de l\u2019EEE n\u2019a lieu qu\u2019avec des garanties appropriées (clauses contractuelles types), comme pour Mapbox.' },
        ],
      },
      {
        h: '6. Durées de conservation',
        blocks: [{ kind: 'table', head: RETENTION_HEADS.fr, rows: retentionRows('fr') }],
      },
      {
        h: '7. Mesures de sécurité',
        blocks: [
          {
            kind: 'list',
            items: [
              'Chiffrement en transit (TLS) et au repos (AES-256)',
              'Contrôle d\u2019accès par rôle et par entreprise ; séparation stricte des données entre entreprises',
              'Stockage chiffré des clés API Chiron',
              'Journaux immuables des envois Chiron',
              'Sauvegardes et procédures de restauration',
            ],
          },
        ],
      },
      {
        h: '8. Violations de données',
        blocks: [
          { kind: 'p', text: 'En cas de violation de données à caractère personnel, APEX Tracker en informe le Client sans retard injustifié après sa découverte, avec les informations nécessaires à la notification à l\u2019autorité de contrôle.' },
        ],
      },
      { h: '9. Droit applicable', blocks: [{ kind: 'p', text: 'Le présent accord est régi par le droit belge. Date de version : ' + LEGAL_VERSION_DATE + '.' }] },
    ],
  },
};

// ---------- ALGEMENE VOORWAARDEN ----------

export const termsDoc: Record<LegalLang, LegalDoc> = {
  nl: {
    title: 'Algemene Voorwaarden',
    versionDate: '25 december 2026',
    sections: [
      { h: '1. Aanbieder', blocks: [{ kind: 'list', items: CONTROLLER.nl }, { kind: 'p', text: 'Versiedatum: ' + '25 december 2026' + '.' }] },
      {
        h: '2. Diensten',
        blocks: [
          { kind: 'p', text: 'APEX Tracker levert een softwareplatform voor ritregistratie, chiron-compliance, dispatch en documentbeheer voor taxibedrijven. De chauffeursapplicatie is beschikbaar bij alle pakketten. Ondersteuning verloopt via WhatsApp (+32 495 81 60 07), voor alle pakketten op dezelfde manier. Er is geen telefonische helpdesk. Schriftelijke kennisgevingen kunnen naar info@apextracker.be.' },
        ],
      },
      {
        h: '3. Abonnement en betaling',
        blocks: [
          { kind: 'p', text: "Bij niet-betaling, of wanneer geen geldige betaalmethode is ingesteld, kan APEX Tracker na een melding in het platform met een termijn van 14 dagen de toegang tot het platform, inclusief de chauffeursapplicatie, opschorten tot de betaling geregeld is. Ritten die op dat moment lopen, kunnen nog worden afgerond. De opschorting laat de verplichtingen van de klant onverlet." },
          {
            kind: 'list',
            items: [
              'Het abonnement wordt per voertuig per maand aangeboden; de prijzen staan op de website en zijn exclusief btw',
              'Bij jaarlijkse betaling geldt een korting van 10%',
              "Er is geen proefperiode. De betaalmethode (SEPA of kaart) wordt bij de start geregistreerd en de eerste periode wordt meteen afgeschreven. Proefperiodes die vóór 10 december 2026 gestart zijn, lopen af zoals afgesproken.",
              'Betaling verloopt via Stripe; facturatie kan via Peppol (Billit)',
              "Het abonnement is op elk moment opzegbaar. De opzegging gaat in op het einde van de lopende betaalde periode: bij maandelijkse betaling het einde van de maand, bij jaarlijkse betaling het einde van het betaalde jaar. Reeds betaalde periodes worden niet terugbetaald.",
            ],
          },
        ],
      },
      {
        h: '4. Verplichtingen van de klant',
        blocks: [
          {
            kind: 'list',
            items: [
              'Correcte bedrijfs-, voertuig- en chauffeursgegevens aanleveren',
              'Zelf beschikken over een geldige exploitatievergunning en Chiron-toegang',
              'Accounts en wachtwoorden geheim houden',
              'De applicatie niet gebruiken voor onwettige doeleinden',
            ],
          },
        ],
      },
      { h: "5. Activering van de Chiron-koppeling", blocks: [{ kind: 'list', items: ["APEX Tracker streeft ernaar de Chiron-koppeling operationeel te maken binnen één (1) werkdag.", "Deze termijn gaat pas in op de werkdag nadat de klant alle voor de registratie vereiste informatie volledig en correct heeft aangeleverd, waaronder minstens: volledige bedrijfsgegevens en KBO-nummer, een geldige exploitatievergunning, de Chiron-toegangsgegevens of de gegevens die nodig zijn om de registratie bij Chiron te doen, en de gegevens van de voertuigen en chauffeurs.", "Werkdagen zijn maandag tot vrijdag, met uitzondering van wettelijke feestdagen in België.", "De termijn geldt niet bij onvolledige of foutieve gegevens, bij vertraging of onbeschikbaarheid van Chiron of andere diensten van de Vlaamse overheid, of bij overmacht. Het niet halen van deze termijn geeft geen recht op schadevergoeding; het is een inspanningsverbintenis.", "Het aanvragen en activeren van de Chiron-API-toegang (test en productie) bij de Vlaamse overheid is de verantwoordelijkheid van de klant. APEX Tracker begeleidt dit, maar kan de activatie niet in de plaats van de klant uitvoeren. Zolang de koppeling niet actief is, worden geen ritten aan Chiron doorgegeven en blijft de klant zelf verantwoordelijk voor de wettelijke ritregistratie.", "Het abonnement en de facturatie lopen volgens artikel 3, ook als de koppeling nog niet actief is om redenen die bij de klant liggen. Dat geldt niet wanneer de vertraging aantoonbaar te wijten is aan APEX Tracker. De klant vrijwaart APEX Tracker voor boetes en aanspraken van derden die voortvloeien uit het niet of laattijdig activeren van de koppeling of het niet registreren van ritten."] }] },
      {
        h: '6. Beschikbaarheid en onderhoud',
        blocks: [
          { kind: 'p', text: 'Wij streven een beschikbaarheid van 99,5% na. Gepland onderhoud wordt waar mogelijk vooraf aangekondigd. Dit is een inspanningsverbintenis: wij garanderen geen beschikbaarheidspercentage en kennen geen servicekredieten toe. Bij storingen die door derden (waaronder het Chiron-platform) veroorzaakt worden, kunnen wij geen resultaat garanderen.' },
        ],
      },
      {
        h: '7. Aansprakelijkheid',
        blocks: [
          { kind: 'p', text: 'APEX Tracker is niet aansprakelijk voor indirecte gevolgschade, waaronder boetes of gemiste inkomsten. De aansprakelijkheid is per gebeurtenis beperkt tot de bedragen die de Klant in de 12 maanden voorafgaand aan de schade heeft betaald, behalve bij opzet of zware fout.' },
        ],
      },
      {
        h: '8. Intellectuele rechten en gegevens',
        blocks: [
          { kind: 'p', text: 'De klant behoudt alle rechten op zijn eigen gegevens. APEX Tracker mag geaggregeerde, niet-identificerende statistieken gebruiken om de dienst te verbeteren.' },
        ],
      },
      {
        h: '9. Beëindiging',
        blocks: [
          { kind: 'p', text: 'Na beëindiging kan de Klant zijn gegevens opvragen; na 30 dagen worden accountgegevens gewist, behalve wat bewaard moet worden op grond van wettelijke verplichtingen.' },
        ],
      },
      {
        h: '10. Betwistingen',
        blocks: [
          { kind: 'p', text: 'Op deze voorwaarden is Belgisch recht van toepassing. Geschillen worden voorgelegd aan de bevoegde rechtbanken van het gerechtelijk arrondissement West-Vlaanderen, afdeling Kortrijk.' },
        ],
      },
      { h: '11. Wijzigingen', blocks: [{ kind: 'p', text: "APEX Tracker kan deze voorwaarden wijzigen. Wezenlijke wijzigingen worden minstens 30 dagen vooraf per e-mail of in het platform aangekondigd. De klant die niet akkoord gaat, kan vóór de ingangsdatum kosteloos opzeggen." }] },
      {
        h: '12. Opstartbegeleiding',
        blocks: [
          {
            kind: 'list',
            items: [
              "Frades BV (APEX Tracker) biedt opstartbegeleiding aan voor wie een taxibedrijf start, zoals het Vergunningsdossier en het Starterspakket. Inhoud en prijs zijn die op de website op het moment van de aanvraag, tenzij schriftelijk (ook via WhatsApp of e-mail) iets anders is afgesproken. Prijzen zijn exclusief btw.",
              "De opdracht komt tot stand zodra de klant opstartbegeleiding aanvraagt en Frades BV met de begeleiding begint, bijvoorbeeld met het intakegesprek. Een ondertekende offerte is daarvoor niet nodig. Deze voorwaarden gelden voor elke opstartbegeleiding.",
              "Opstartbegeleiding is een aparte opdracht, los van het abonnement. Het niet afsluiten, opzeggen of beëindigen van het abonnement verandert niets aan de vergoeding voor de begeleiding.",
              `Betaling: ${startupPricing.startPaymentPercent}% bij de start en ${startupPricing.readyPaymentPercent}% wanneer het dossier klaar is om in te dienen. Facturen zijn betaalbaar binnen 14 dagen na factuurdatum.`,
              `Stopt de klant voordat het dossier klaar is, dan blijft de eerste ${startupPricing.startPaymentPercent}% verschuldigd. Is het dossier klaar om in te dienen, dan is het volledige bedrag verschuldigd, ook als de klant het niet indient.`,
              "Bij het Starterspakket maken de inbegrepen maanden APEX Tracker deel uit van het pakket. Ze zijn geen afzonderlijk tegoed: bij opzegging van het abonnement binnen die periode volgt geen terugbetaling of verrekening.",
              "Frades BV levert een inspanningsverbintenis: een volledig en correct voorbereid dossier op basis van de gegevens die de klant aanlevert. De klant dient de aanvraag zelf in met zijn itsme of eID. De beslissing ligt bij de gemeente: er is geen garantie dat de vergunning wordt toegekend, noch op de doorlooptijd.",
              "Bij laattijdige betaling is van rechtswege en zonder ingebrekestelling verwijlintrest verschuldigd volgens de wet van 2 augustus 2002 betreffende de bestrijding van de betalingsachterstand bij handelstransacties, en een forfaitaire vergoeding van € 40 voor invorderingskosten.",
            ],
          },
        ],
      },
    ],
  },
  en: {
    title: 'Terms and Conditions',
    versionDate: '25 December 2026',
    sections: [
      { h: '1. Provider', blocks: [{ kind: 'list', items: CONTROLLER.en }, { kind: 'p', text: 'Version date: ' + '25 December 2026' + '.' }] },
      {
        h: '2. Services',
        blocks: [
          { kind: 'p', text: 'APEX Tracker provides a software platform for trip registration, Chiron compliance, dispatch and document management for taxi companies. The driver app is included in every plan. Support is provided via WhatsApp (+32 495 81 60 07), in the same way for every plan. There is no telephone helpdesk. Written notices can be sent to info@apextracker.be.' },
        ],
      },
      {
        h: '3. Subscription and payment',
        blocks: [
          { kind: 'p', text: "In the event of non-payment, or when no valid payment method has been set up, APEX Tracker may suspend access to the platform, including the driver application, after a notification in the platform allowing 14 days, until payment is arranged. Trips in progress at that time can still be completed. Suspension does not affect the customer’s obligations." },
          {
            kind: 'list',
            items: [
              'The subscription is priced per vehicle per month; prices are on the website and exclude VAT',
              'An annual discount of 10% applies to yearly payment',
              "There is no trial period. The payment method (SEPA or card) is registered at the start and the first period is charged immediately. Trials started before 10 December 2026 run until their agreed end date.",
              'Payment is processed via Stripe; invoicing can use Peppol (Billit)',
              "The subscription can be cancelled at any time. Cancellation takes effect at the end of the current paid period: the end of the month for monthly billing, the end of the paid year for yearly billing. Periods already paid are not refunded.",
            ],
          },
        ],
      },
      {
        h: '4. Customer obligations',
        blocks: [
          {
            kind: 'list',
            items: [
              'Provide accurate company, vehicle and driver data',
              'Hold a valid operating licence and Chiron access',
              'Keep accounts and passwords confidential',
              'Not use the application for unlawful purposes',
            ],
          },
        ],
      },
      { h: "5. Activation of the Chiron connection", blocks: [{ kind: 'list', items: ["APEX Tracker aims to make the Chiron connection operational within one (1) business day.", "This period only starts on the business day after the customer has supplied all required registration information completely and correctly, including at least: full company details and KBO number, a valid operating licence, Chiron access credentials or the information required to register with Chiron, and vehicle and driver details.", "Business days are Monday to Friday, excluding statutory public holidays in Belgium.", "The period does not apply to incomplete or incorrect information, delays or unavailability of Chiron or other Flemish government services, or force majeure. Failure to meet this period gives no right to damages; this is a best-efforts obligation.", "Requesting and activating Chiron API access (test and production) with the Flemish government is the customer's responsibility. APEX Tracker guides this process but cannot carry out the activation on the customer's behalf. As long as the connection is not active, no trips are transmitted to Chiron and the customer remains responsible for the statutory trip registration.", "The subscription and billing continue in accordance with article 3, even if the connection is not yet active for reasons attributable to the customer. This does not apply where the delay is demonstrably attributable to APEX Tracker. The customer indemnifies APEX Tracker against fines and third-party claims arising from failing to activate, or late activation of, the connection or from failing to register trips."] }] },
      {
        h: '6. Availability and maintenance',
        blocks: [
          { kind: 'p', text: 'We aim for 99.5% availability. Planned maintenance is announced in advance where possible. This is a best-efforts obligation: we do not guarantee an availability percentage and do not grant service credits. For outages caused by third parties (including the Chiron platform) we cannot guarantee outcomes.' },
        ],
      },
      {
        h: '7. Liability',
        blocks: [
          { kind: 'p', text: 'APEX Tracker is not liable for indirect consequential damage, including fines or lost revenue. Liability per event is limited to the amounts paid by the Customer in the 12 months preceding the damage, except in cases of intent or gross negligence.' },
        ],
      },
      {
        h: '8. Intellectual property and data',
        blocks: [
          { kind: 'p', text: 'The Customer retains all rights to its own data. APEX Tracker may use aggregated, non-identifying statistics to improve the service.' },
        ],
      },
      {
        h: '9. Termination',
        blocks: [
          { kind: 'p', text: 'After termination, the Customer may request its data; after 30 days account data is deleted, except what must be retained under legal obligations.' },
        ],
      },
      {
        h: '10. Disputes',
        blocks: [
          { kind: 'p', text: 'These terms are governed by Belgian law. Disputes are brought before the competent courts of the judicial district of West Flanders, Kortrijk division.' },
        ],
      },
      { h: '11. Changes', blocks: [{ kind: 'p', text: "APEX Tracker may amend these terms. Material changes are announced at least 30 days in advance by email or in the platform. A customer who does not agree may cancel free of charge before the effective date." }] },
      {
        h: '12. Start-up assistance',
        blocks: [
          {
            kind: 'list',
            items: [
              "Frades BV (APEX Tracker) offers start-up assistance for people starting a taxi company, such as the Permit file and the Starter package. Content and price are those shown on the website at the time of the request, unless otherwise agreed in writing (including via WhatsApp or e-mail). Prices exclude VAT.",
              "The assignment is formed as soon as the customer requests start-up assistance and Frades BV starts the assistance, for example with the intake conversation. No signed quote is required. These terms apply to all start-up assistance.",
              "Start-up assistance is a separate assignment, independent of the subscription. Not taking out, cancelling or ending the subscription does not affect the fee for the assistance.",
              `Payment: ${startupPricing.startPaymentPercent}% at the start and ${startupPricing.readyPaymentPercent}% when the file is ready to be submitted. Invoices are payable within 14 days of the invoice date.`,
              `If the customer stops before the file is ready, the first ${startupPricing.startPaymentPercent}% remains due. Once the file is ready to be submitted, the full amount is due, even if the customer does not submit it.`,
              "In the Starter package, the included months of APEX Tracker are part of the package. They are not a separate credit: cancelling the subscription within that period gives no refund or set-off.",
              "Frades BV provides a best-efforts obligation: a complete and correctly prepared file based on the information supplied by the customer. The customer submits the application with their own itsme or eID. The decision lies with the municipality: there is no guarantee that the permit will be granted, nor of the processing time.",
              "In case of late payment, interest is due by operation of law and without notice of default under the Belgian Act of 2 August 2002 on combating late payment in commercial transactions, together with a fixed compensation of € 40 for recovery costs.",
            ],
          },
        ],
      },
    ],
  },
  fr: {
    title: 'Conditions générales',
    versionDate: '25 décembre 2026',
    sections: [
      { h: '1. Fournisseur', blocks: [{ kind: 'list', items: CONTROLLER.fr }, { kind: 'p', text: 'Date de version : ' + '25 décembre 2026' + '.' }] },
      {
        h: '2. Services',
        blocks: [
          { kind: 'p', text: 'APEX Tracker fournit une plateforme logicielle d\u2019enregistrement des courses, de conformité Chiron, de dispatch et de gestion documentaire pour les entreprises de taxi. L\u2019application chauffeur est incluse dans tous les forfaits. Le support se fait via WhatsApp (+32 495 81 60 07), de la même manière pour tous les forfaits. Il n\u2019y a pas de helpdesk téléphonique. Les notifications écrites peuvent être envoyées à info@apextracker.be.' },
        ],
      },
      {
        h: '3. Abonnement et paiement',
        blocks: [
          { kind: 'p', text: "En cas de non-paiement, ou lorsqu’aucun moyen de paiement valide n’est configuré, APEX Tracker peut, après une notification dans la plateforme accordant un délai de 14 jours, suspendre l’accès à la plateforme, y compris à l’application chauffeur, jusqu’à régularisation du paiement. Les courses en cours à ce moment peuvent encore être terminées. La suspension ne porte pas atteinte aux obligations du client." },
          {
            kind: 'list',
            items: [
              'L\u2019abonnement est proposé par véhicule et par mois ; les prix figurent sur le site et s\u2019entendent hors TVA',
              'Une remise annuelle de 10% s\u2019applique au paiement annuel',
              "Il n’y a pas de période d’essai. Le moyen de paiement (SEPA ou carte) est enregistré dès le départ et la première période est prélevée immédiatement. Les essais commencés avant le 10 décembre 2026 se poursuivent jusqu’à leur date de fin convenue.",
              'Le paiement passe par Stripe ; la facturation peut se faire via Peppol (Billit)',
              "L’abonnement est résiliable à tout moment. La résiliation prend effet à la fin de la période payée en cours : fin du mois en paiement mensuel, fin de l’année payée en paiement annuel. Les périodes déjà payées ne sont pas remboursées.",
            ],
          },
        ],
      },
      {
        h: '4. Obligations du client',
        blocks: [
          {
            kind: 'list',
            items: [
              'Fournir des données exactes sur l\u2019entreprise, les véhicules et les chauffeurs',
              'Détenir une licence d\u2019exploitation valide et un accès Chiron',
              'Garder les comptes et mots de passe secrets',
              'Ne pas utiliser l\u2019application à des fins illégales',
            ],
          },
        ],
      },
      { h: "5. Activation de la connexion Chiron", blocks: [{ kind: 'list', items: ["APEX Tracker s’efforce de rendre la connexion Chiron opérationnelle sous un (1) jour ouvrable.", "Ce délai ne commence que le jour ouvrable suivant la remise par le client de toutes les informations requises pour l’inscription, complètes et correctes, notamment au minimum : les coordonnées complètes de l’entreprise et le numéro KBO, une licence d’exploitation valide, les identifiants Chiron ou les informations nécessaires à l’inscription auprès de Chiron, ainsi que les données des véhicules et des chauffeurs.", "Les jours ouvrables sont du lundi au vendredi, à l’exception des jours fériés légaux en Belgique.", "Le délai ne s’applique pas en cas d’informations incomplètes ou incorrectes, de retard ou d’indisponibilité de Chiron ou d’autres services du gouvernement flamand, ou de force majeure. Le non-respect du délai ne donne droit à aucune indemnisation ; il s’agit d’une obligation de moyens.", "La demande et l’activation de l’accès à l’API Chiron (test et production) auprès du gouvernement flamand relèvent de la responsabilité du client. APEX Tracker accompagne cette démarche, mais ne peut pas effectuer l’activation à la place du client. Tant que la connexion n’est pas active, aucune course n’est transmise à Chiron et le client reste responsable de l’enregistrement légal des courses.", "L’abonnement et la facturation se poursuivent conformément à l’article 3, même si la connexion n’est pas encore active pour des raisons imputables au client. Cela ne s’applique pas lorsque le retard est manifestement imputable à APEX Tracker. Le client garantit APEX Tracker contre les amendes et les réclamations de tiers résultant de la non-activation ou de l’activation tardive de la connexion, ou de l’absence d’enregistrement des courses."] }] },
      {
        h: '6. Disponibilité et maintenance',
        blocks: [
          { kind: 'p', text: 'Nous visons une disponibilité de 99,5%. La maintenance planifiée est annoncée à l\u2019avance lorsque c\u2019est possible. Pour les interruptions causées par des tiers (y compris la plateforme Chiron), nous ne pouvons garantir de résultat. Il s\u2019agit d\u2019une obligation de moyens : nous ne garantissons aucun pourcentage de disponibilité et n\u2019accordons pas de crédits de service.' },
        ],
      },
      {
        h: '7. Responsabilité',
        blocks: [
          { kind: 'p', text: 'APEX Tracker n\u2019est pas responsable des dommages indirects consécutifs, y compris les amendes ou pertes de revenus. La responsabilité par événement est limitée aux montants payés par le Client au cours des 12 mois précédant le dommage, sauf intention ou faute grave.' },
        ],
      },
      {
        h: '8. Propriété intellectuelle et données',
        blocks: [
          { kind: 'p', text: 'Le Client conserve tous les droits sur ses propres données. APEX Tracker peut utiliser des statistiques agrégées non identifiantes pour améliorer le service.' },
        ],
      },
      {
        h: '9. Résiliation',
        blocks: [
          { kind: 'p', text: 'Après résiliation, le Client peut demander ses données ; après 30 jours, les données de compte sont effacées, sauf ce qui doit être conservé en vertu d\u2019obligations légales.' },
        ],
      },
      {
        h: '10. Litiges',
        blocks: [
          { kind: 'p', text: 'Les présentes conditions sont régies par le droit belge. Les litiges relèvent des tribunaux compétents de l\u2019arrondissement judiciaire de Flandre occidentale, division de Courtrai.' },
        ],
      },
      { h: '11. Modifications', blocks: [{ kind: 'p', text: "APEX Tracker peut modifier les présentes conditions. Les modifications substantielles sont annoncées au moins 30 jours à l’avance par e-mail ou dans la plateforme. Le client qui n’est pas d’accord peut résilier sans frais avant la date d’entrée en vigueur." }] },
      {
        h: '12. Accompagnement au démarrage',
        blocks: [
          {
            kind: 'list',
            items: [
              "Frades BV (APEX Tracker) propose un accompagnement au démarrage pour les personnes qui lancent une entreprise de taxi, comme le Dossier de licence et le Pack démarrage. Le contenu et le prix sont ceux indiqués sur le site au moment de la demande, sauf accord écrit contraire (y compris par WhatsApp ou e-mail). Les prix s’entendent hors TVA.",
              "La mission est conclue dès que le client demande l’accompagnement et que Frades BV le commence, par exemple par l’entretien d’accueil. Aucun devis signé n’est nécessaire. Les présentes conditions s’appliquent à tout accompagnement au démarrage.",
              "L’accompagnement au démarrage est une mission distincte, indépendante de l’abonnement. Le fait de ne pas souscrire, de résilier ou de mettre fin à l’abonnement n’a aucune incidence sur la rémunération de l’accompagnement.",
              `Paiement : ${startupPricing.startPaymentPercent}% au démarrage et ${startupPricing.readyPaymentPercent}% lorsque le dossier est prêt à être introduit. Les factures sont payables dans les 14 jours suivant la date de facture.`,
              `Si le client arrête avant que le dossier soit prêt, les premiers ${startupPricing.startPaymentPercent}% restent dus. Une fois le dossier prêt à être introduit, le montant total est dû, même si le client ne l’introduit pas.`,
              "Dans le Pack démarrage, les mois d’APEX Tracker inclus font partie du pack. Ils ne constituent pas un crédit distinct : la résiliation de l’abonnement pendant cette période ne donne lieu à aucun remboursement ni compensation.",
              "Frades BV est tenue d’une obligation de moyens : un dossier complet et correctement préparé sur la base des informations fournies par le client. Le client introduit lui-même la demande avec son itsme ou son eID. La décision appartient à la commune : il n’y a aucune garantie que la licence soit accordée, ni quant au délai de traitement.",
              "En cas de retard de paiement, des intérêts de retard sont dus de plein droit et sans mise en demeure conformément à la loi du 2 août 2002 concernant la lutte contre le retard de paiement dans les transactions commerciales, ainsi qu’une indemnité forfaitaire de 40 € pour frais de recouvrement.",
            ],
          },
        ],
      },
    ],
  },
};
