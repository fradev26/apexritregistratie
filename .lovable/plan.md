

## Plan: API Wizard consistent maken op alle locaties

### Analyse huidige situatie

De API wizard stepper (`ApiWizardStepper`) wordt momenteel alleen gebruikt in:
- **`ApiTab.tsx`** (onboarding flow) — heeft de wizard ✓
- **`SettingsTab.tsx`** (dashboard) — hergebruikt `<ApiTab>` dus heeft de wizard ✓

Plaatsen waar API-setup verschijnt ZONDER de wizard:
1. **Dashboard sidebar** — geen apart "API" menu-item; API zit verborgen onder "Settings"
2. **API waarschuwingsbanner** (`ManagerDashboardLayout.tsx`) — stuurt naar Settings, niet direct naar de API wizard
3. **`EditCredentialsDialog.tsx`** — losstaand dialog zonder wizard context, en wordt nergens geïmporteerd (dode code)
4. **Admin `ChironTestPhaseSection.tsx`** — admin-specifieke compacte weergave zonder wizard

### Wijzigingen

**1. Eigen "API" menu-item toevoegen aan Dashboard sidebar**

In `DashboardSidebar.tsx`: voeg een `{ id: 'api', title: 'API', icon: Plug }` menu-item toe tussen "assignments" en "settings".

In `ManagerDashboardLayout.tsx`: voeg een `case 'api'` toe aan `renderContent()` die `<ApiTab companyId={companyId} showOnboardingCard={false} />` rendert — dezelfde wizard als in Settings, maar direct bereikbaar.

**2. API waarschuwingsbanner linkt naar "API" view ipv "Settings"**

In `ManagerDashboardLayout.tsx`: wijzig `onClick={() => setActiveView('settings')}` naar `setActiveView('api')` zodat de banner direct naar de API wizard navigeert.

**3. Verwijder `EditCredentialsDialog.tsx` (dode code)**

Dit component wordt nergens geïmporteerd en dupliceert functionaliteit die al in de wizard zit. Opruimen.

**4. Verwijder API sectie uit SettingsTab**

Omdat API nu een eigen menu-item heeft, hoeft `<ApiTab>` niet meer in `SettingsTab.tsx` te staan. Verwijder de import en het `<ApiTab>` blok uit de Settings pagina.

**5. Vertalingen toevoegen**

Voeg `manager.layout.menu.api` toe aan NL/EN/FR voor het sidebar menu label ("API Koppeling" / "API Connection" / "Connexion API").

### Resultaat
- Eén duidelijke "API" bestemming in het dashboard met de 3-staps wizard
- Waarschuwingsbanner navigeert direct naar de wizard
- Geen dubbele API-secties meer (Settings vs apart)
- Dode code opgeruimd

