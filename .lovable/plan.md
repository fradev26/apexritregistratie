

# Kritische Analyse: Onboarding Flow APEX Tracker

## Huidige Flow (stap-voor-stap)

```text
Landing Page (RegistrationForm)     Manager Login Screen (Register tab)
         |                                    |
         v                                    v
   Submits to company_registrations     create-manager-user edge function
   (passive lead capture, no account)   (creates company + auth user + role)
                                              |
                                              v
                                      Auto-login → ManagerLayout
                                              |
                                              v
                              ┌─── 4-Tab Onboarding ───┐
                              │                         │
                              │  1. Bedrijf (company)   │
                              │  2. Abonnement (sub)    │
                              │  3. Vloot (fleet)       │
                              │     └─ Voertuigen       │
                              │     └─ Chauffeurs       │
                              │     └─ Toewijzingen     │
                              │  4. API (chiron)        │
                              │     └─ Credentials      │
                              │     └─ Test Phase       │
                              │     └─ Production       │
                              │     └─ Documents        │
                              └─────────────────────────┘
                                              |
                              (stap 1-3 required, 4 optional)
                                              |
                                              v
                                   Completion Modal → Dashboard
```

## Gevonden Inefficiënties & Problemen

### 1. Dubbele registratiepaden (HOOG)
- **Landing page** `RegistrationForm`: stuurt data naar `company_registrations` tabel als passieve lead — maakt GEEN account aan
- **Manager login screen** `Register` tab: roept `create-manager-user` aan — maakt WEL account + bedrijf aan
- **Probleem**: Een gebruiker die via de landing page registreert, moet daarna OPNIEUW registreren op `/manager`. De landing page registratie leidt nergens toe. Er is geen redirect of auto-account-aanmaak.

### 2. Dubbele data-invoer bij registratie → Stap 1 (HOOG)
- Bij registratie op `/manager` voert de gebruiker bedrijfsnaam en KBO al in
- In Stap 1 (Bedrijf) moet dezelfde data opnieuw worden bevestigd, PLUS het exploitatievergunningsnummer
- De stap is eigenlijk al deels compleet bij registratie, maar de gebruiker moet toch handmatig opslaan
- **Suggestie**: Vraag exploitatievergunningsnummer al bij registratie, of markeer stap 1 automatisch als compleet als data er al is

### 3. Vloot-tab is 3 substappen in 1 tab (MIDDEL)
- Voertuigen → Chauffeurs → Toewijzingen zijn drie aparte acties die elk een dialog vereisen
- De chauffeur-aanmaak vereist ook het genereren van login-credentials (apart dialog)
- De toewijzing vereist dat zowel voertuig als chauffeur bestaan
- **Probleem**: Dit is de zwaarste stap maar is gepresenteerd als één tab. Auto-advance werkt, maar gebruiker moet 3x een formulier invullen + 1x credentials genereren = 4 acties minimum
- **Suggestie**: Overweeg wizard-achtige begeleiding binnen deze stap

### 4. API-stap blokkering (MIDDEL)
- API is optioneel voor onboarding-voltooiing (goed), maar de testfase vereist 10 succesvolle berichten naar Chiron
- Als een klant test-credentials invult, begint een batch van 10 testritten automatisch
- Na succesvolle test moet de klant PRODUCTIE-credentials invullen (apart formulier)
- **Probleem**: De klant moet twee keer credentials invullen (test + productie) en wachten op de testfase. Voor klanten zonder echte Chiron-account is dit een dead-end.

### 5. Subscription-stap opent extern venster (MIDDEL)
- Stripe checkout opent in een nieuw tabblad
- Na betaling moet de gebruiker terugkeren en wachten op polling
- **Probleem**: Gebruiker kan verdwalen na Stripe redirect. Polling-interval en UX feedback bij terugkeer zijn niet zichtbaar onderzocht.

### 6. Sample rides generatie timing (LAAG)
- `generate-sample-rides` wordt pas aangeroepen NA het opslaan van API credentials
- Maar de Vloot-stap (stap 3) moet al een driver + vehicle hebben
- **Efficiëntie**: De edge function checkt correct of er al ritten bestaan en gebruikt de echte driver/vehicle. Dit werkt goed.

### 7. Onboarding completion check maakt te veel queries (LAAG)
- `useOnboardingProgress` voert 5 parallelle queries uit + 1 edge function call (`check-subscription`) bij elke check
- Dit wordt herhaald bij elke `refreshProgress` call
- **Suggestie**: Combineer in één RPC functie server-side

### 8. Geen voortgang-persistentie in URL (LAAG)
- Als een gebruiker de pagina herlaadt, wordt de eerste onvoltooide tab automatisch geselecteerd (goed)
- Maar deeplinks naar specifieke stappen werken niet (bijv. `/manager?tab=fleet`)

## Voorgesteld Verbeterplan

### Prioriteit 1: Unificeer registratiepaden
- Landing page registratie → direct `create-manager-user` aanroepen (met wachtwoord-veld toevoegen) OF redirect naar `/manager?tab=register` met pre-filled data
- Elimineer de passieve `company_registrations` insert als standalone actie

### Prioriteit 2: Reduceer stap 1 frictie
- Voeg `exploitatievergunning_nummer` toe aan het registratieformulier op `/manager`
- Auto-complete stap 1 als bedrijfsnaam + KBO + exploitatievergunning al zijn ingevuld bij registratie
- Sla de "Bedrijf" tab over als deze al compleet is

### Prioriteit 3: Vereenvoudig Vloot-stap
- Na het toevoegen van een voertuig, toon direct het chauffeur-formulier (geen tab-switch nodig)
- Na het toevoegen van een chauffeur met credentials, maak automatisch een toewijzing aan als er exact 1 voertuig en 1 chauffeur is
- Dit reduceert 4 acties naar 2 acties voor het simpelste scenario (1 voertuig, 1 chauffeur)

### Prioriteit 4: Optimaliseer onboarding progress queries
- Maak een `get_onboarding_status(company_id)` RPC functie die alle checks in één query doet
- Reduceer 5 queries + 1 edge function tot 1 RPC call

### Prioriteit 5: Verbeter Stripe return-flow
- Voeg `?checkout=success` query parameter toe na Stripe return
- Toon een duidelijke "Betaling ontvangen" banner bij terugkeer

