# Admin: pauzeren & stopzetten van abonnementen

## Doel
Platform admin moet vanuit het admin-dashboard (Bedrijven-tab → bedrijfsdetail) een actief abonnement kunnen **pauzeren**, **hervatten** of **stopzetten**, met audit-trail. Vandaag bestaat enkel `admin_grant_manual_subscription` (toekennen) en `cancel_my_subscription` (self-service). Er is geen admin-side cancel of pauze.

## Semantiek
- **Stopzetten (cancel)**: definitief einde — `subscriptions.status = 'cancelled'`, `companies.subscription_source = 'none'`, `manual_status = 'cancelled'`, `plan_selected_at = NULL`. Toegang verdwijnt. Geen factuur-herinneringen.
- **Pauzeren**: tijdelijk opschorten — `subscriptions.status = 'paused'`, `paused_at` gezet, `manual_status = 'paused'`. App behandelt bedrijf alsof er **geen actief abonnement** is (zelfde gedrag als cancel) tot admin hervat. Maandelijkse factuur-herinneringen worden niet verstuurd (cron filtert op `status = 'active'`).
- **Hervatten**: zet `status` terug op `'active'`, wist `paused_at`, herstelt `manual_status = 'active'` en `subscription_source = 'manual'`.

## Backend

### Migratie
- Voeg kolommen `paused_at timestamptz NULL` en `resumed_at timestamptz NULL` toe aan `public.subscriptions` (status blijft text — `'paused'` is gewoon een nieuwe waarde).
- Nieuwe RPC's (`SECURITY DEFINER`, alleen `platform_admin`):
  - `admin_cancel_subscription(_company_id uuid, _reason text)` — spiegelt `cancel_my_subscription` maar zonder manager-check; audit-actie `'admin_cancel'`.
  - `admin_pause_subscription(_company_id uuid, _reason text)` — zet sub naar `paused`, vult `paused_at`, zet `companies.manual_status = 'paused'` en `subscription_source = 'none'` (zodat `get_effective_subscription` `subscribed=false` teruggeeft). Audit `'admin_pause'`.
  - `admin_resume_subscription(_company_id uuid)` — herstelt naar `active`, zet `subscription_source = 'manual'`, `manual_status = 'active'`, vult `resumed_at`. Audit `'admin_resume'`. Faalt als er geen pauze-rij bestaat.
- `GRANT EXECUTE ... TO authenticated` voor alle drie (interne `has_role`-check beschermt).

### Geen wijziging nodig aan
- `get_effective_subscription` — leest reeds enkel `subscription_source = 'manual'` met `manual_status = 'active'`, dus pauze/cancel = automatisch "niet geabonneerd".
- `billing-notifications-cron` — filtert al op `status = 'active'`.
- Stripe-flow blijft buiten scope (deze functies werken enkel op manueel abonnement; cancel-RPC weigert indien `stripe_subscription_id` met actieve Stripe-status).

## Frontend

### `src/components/admin/tabs/CompaniesTab.tsx` — Abonnement-blok in detail-drawer
Onder het bestaande "Abonnement"-grid (regel 780-808), drie nieuwe knoppen + bevestigingsdialogen, enkel zichtbaar voor admins en wanneer `subscription_source IN ('manual')`:

- **"Pauzeren"** (variant outline) — toont als `manual_status = 'active'`. Opent AlertDialog met optionele reden-textarea, roept `admin_pause_subscription` aan, refetch.
- **"Hervatten"** (variant default) — toont als `manual_status = 'paused'`. Bevestigingsdialog → `admin_resume_subscription` → refetch.
- **"Stopzetten"** (variant destructive) — toont als `manual_status IN ('active','paused')`. AlertDialog met verplichte reden, roept `admin_cancel_subscription` aan, refetch.

Status-badge in het bestaande grid uitbreiden zodat `paused` zichtbaar is ("⏸ Gepauzeerd").

### Geen nieuwe vertalingen nodig
Admin-UI is NL-only (bestaande conventie in `CompaniesTab.tsx`).

## Bestanden
- **Migratie (nieuw):** kolommen `paused_at` / `resumed_at` + 3 nieuwe RPC's + GRANTs.
- **Edit:** `src/components/admin/tabs/CompaniesTab.tsx` — knoppen, dialogen, RPC-calls, status-weergave.

## Buiten scope
- Geen wijzigingen aan manager self-service (`SubscriptionTab.tsx` blijft zoals goedgekeurd in vorige plan).
- Geen pro-rata facturatie of e-mailnotificatie bij pauze/cancel — kan in latere iteratie.
- Geen Stripe-cancel via dit pad (admin moet dat in Stripe doen; UI toont waarschuwing als bedrijf actieve Stripe-sub heeft).
