
Gebruiker wil: klanten moeten admin-hulp kunnen aanvragen voor het instellen van hun API-koppeling. Dit bouwt voort op het vorige plan (admin kan API koppelen voor klanten).

Bekijk huidige flow: in `ApiTab.tsx` zien klanten Stap 1 (credentials invoeren). Als ze vastlopen is er nu geen knop om hulp te vragen. Het Help-systeem bestaat al (`mem://features/admin-dashboard/support-system` — hybride chatbot + admin intervention).

## Plan: "Hulp aanvragen bij API-koppeling"

### 1. Nieuwe tabel: `api_setup_requests`
```
- id, company_id, requested_by (user_id)
- status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
- reason (text, optioneel — wat lukt niet)
- contact_phone (optioneel — voor terugbellen)
- preferred_contact_method: 'email' | 'phone'
- admin_notes, assigned_admin_id
- created_at, updated_at, completed_at
```
RLS: managers zien/maken eigen requests; admins zien/beheren alle.

### 2. UI in `ApiTab.tsx` (Stap 1)
- Nieuwe sectie onderaan credentials-form: **"Loopt het vast? Laat ons het voor u doen"**
- Knop "Hulp aanvragen" → opent `RequestApiHelpDialog`
- Dialog vraagt: reden (vrije tekst), telefoon (optioneel), voorkeur contact (email/telefoon)
- Bij verzending: insert in `api_setup_requests` + edge function stuurt notificatie naar admin
- Na verzending: status-badge "Hulp aangevraagd op [datum] — wij nemen contact op"

### 3. Edge function: `request-api-help`
- Ontvangt request, valideert input (zod)
- Insert in `api_setup_requests`
- Stuurt e-mail naar `ADMIN_NOTIFICATION_EMAIL` met klantgegevens + reden
- Stuurt bevestigingsmail naar klant

### 4. Admin dashboard: nieuwe sectie in `CompaniesTab`
- Filter/badge "API-hulp aangevraagd" bovenaan
- Per request: klant info, reden, contact-voorkeur, knoppen: "Toewijzen aan mij", "Markeer als opgelost", "Open onboarding preview" (bestaande `AdminCompanyOnboardingView`)
- Vanuit preview kan admin via bestaand admin-API-flow (uit vorig plan) credentials invoeren namens klant

### 5. Notificatie-loop terug naar klant
- Wanneer admin status → 'completed' zet: edge function stuurt e-mail "Uw API-koppeling is geactiveerd"
- In `ApiTab` toont klant nu credentials-saved status (testfase start automatisch)

### 6. i18n
- NL/EN/FR vertalingen voor knop, dialog, statusberichten, e-mails

### Bestanden (nieuw / gewijzigd)
**Nieuw:**
- migration: `api_setup_requests` tabel + RLS
- `supabase/functions/request-api-help/index.ts`
- `supabase/functions/notify-api-help-completed/index.ts` (of trigger via DB-update + bestaande mail-queue)
- `src/components/manager/dialogs/RequestApiHelpDialog.tsx`
- `src/components/admin/tabs/ApiHelpRequestsTab.tsx` (of sectie in CompaniesTab)
- `src/hooks/useApiSetupRequest.ts`

**Gewijzigd:**
- `src/components/manager/tabs/ApiTab.tsx` — hulp-knop + status-banner
- `src/components/admin/tabs/CompaniesTab.tsx` — badge "Hulp gevraagd" + actie
- `src/i18n/locales/{nl,en,fr}.json` — nieuwe sleutels onder `manager.api.help.*` en `admin.apiHelp.*`

### Veiligheid & UX
- Geen credentials in dialog (klant geeft alleen reden door)
- Rate-limit: 1 actieve request per company tegelijk
- Klant kan eigen request annuleren zolang status = 'pending'
- Admin actie wordt gelogd in `admin_activity_log`

### Resultaat
Klant ziet duidelijke escape-hatch op de moeilijkste onboarding-stap. Admin krijgt een overzicht van alle hulpverzoeken en kan met één klik de bestaande "preview & koppel namens klant"-flow openen. Klant ontvangt e-mail wanneer alles klaar is.
