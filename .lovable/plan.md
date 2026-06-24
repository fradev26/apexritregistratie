
## Doel
Admin-dashboard rustiger maken zonder functionaliteit te verliezen. Niets uit Dashboard-tab verwijderen, alle bestaande tabs blijven bereikbaar — maar verwante onderdelen worden gegroepeerd en de dev-only Stripe-testcheckout gaat eruit.

## Wijzigingen

### 1. Top-tabs: 8 → 5
Huidig: Dashboard · Bedrijven · Monitoring · Proactief · Voice of Customer · Facturen · Stripe & Peppol · Help

Nieuw:
- **Dashboard** — ongewijzigd
- **Bedrijven** — ongewijzigd
- **Monitoring** — ongewijzigd (Compliance / Foutmeldingen / API)
- **Financieel** *(nieuw, gegroepeerd)* — sub-tabs: Stripe & Peppol · Facturen
- **Support** *(nieuw, gegroepeerd)* — sub-tabs: Help · Proactief · Voice of Customer

Voordeel: 5 tabs passen comfortabel zonder `grid-cols-8` truc en de TabsList hoeft niet meer horizontaal te schrappen op kleinere schermen.

### 2. StripeTestPanel verwijderen
`StripeMonitoringTab` rendert nu een `<StripeTestPanel />` blok (dev-only test-checkout). Dit blok wordt verwijderd uit de tab. Het bestand `src/components/admin/tabs/StripeTestPanel.tsx` blijft staan (kan later nog gebruikt worden) maar wordt niet meer geïmporteerd of gerenderd. Bijhorende `list_test_prices` / `create_trial_checkout`-knoppen zijn dus niet meer zichtbaar in de UI.

### 3. Dashboard
Geen wijzigingen — MRR-hero, tier-breakdown, KPI's, funnel, asset overview blijven exact zoals nu.

## Technisch
- `src/components/admin/AdminLayout.tsx`: TabsList van `grid-cols-8` → `grid-cols-5`, twee nieuwe wrapper-componenten (`FinancialTab`, `SupportTab`) die intern shadcn `Tabs` gebruiken voor de sub-tabs. Iconen: `Wallet` voor Financieel, `LifeBuoy` voor Support.
- `src/components/admin/tabs/StripeMonitoringTab.tsx`: import + render van `StripeTestPanel` verwijderen. Rest van het bestand (monitoring-statistieken) blijft.
- Geen wijzigingen aan `DashboardTab`, `CompaniesTab`, `MonitoringTab`, `ProactiveHelpTab`, `VoiceOfCustomerTab`, `InvoicesTab`, `AdminHelpTab`, of edge functions.
- Geen database- of routewijzigingen.

## Niet in scope
- TestimonialsTab (zit nu al niet in de TabsList, blijft zo).
- Pricing Sync panel in Monitoring blijft staan.
- Geen herontwerp van individuele tab-content.
