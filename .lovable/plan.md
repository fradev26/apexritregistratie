

# CRM Sales Pipeline — Integratieplan

## Samenvatting

Bouw een volledig CRM-systeem (Sales Pipeline + Dashboard) in het bestaande Apex project. Het systeem krijgt eigen routes (`/crm`, `/crm/login`) en is volledig gescheiden van de bestaande admin/manager/driver functionaliteit.

## Belangrijk conflict: `app_role` enum

Het project heeft al een `app_role` enum met waarden: `platform_admin`, `company_manager`, `driver`. De CRM-prompt vraagt om `admin`, `user`, `sales`. We voegen de nieuwe rollen toe aan de bestaande enum zodat alles compatibel blijft.

---

## Stap 1: Database migratie

Een enkele SQL-migratie die het volgende aanmaakt:

1. **Uitbreiding `app_role` enum** — voeg `sales` toe (de bestaande `platform_admin` fungeert als `admin`)
2. **Tabel `pipeline_leads`** — alle lead-velden (company, contact, adres, score, status, pipeline_value, follow-up, demo, etc.)
3. **Tabel `sales_team`** — naam, email
4. **Tabel `lead_activities`** — activity logging met type, beschrijving, performed_by
5. **Tabel `chat_leads`** — AI chatbot leads (name, email, messages jsonb, conversation_summary)
6. **Functie `is_sales_with_access`** — controleert sales-toegang op basis van lead status en toewijzing
7. **Trigger `update_updated_at`** — op pipeline_leads en chat_leads
8. **RLS policies** — admin (platform_admin) krijgt volledige CRUD; sales krijgt beperkte toegang; chat_leads INSERT voor anon

---

## Stap 2: Edge Functions

### `create-sales-user`
- Maakt auth user aan met tijdelijk wachtwoord
- Wijst `sales` rol toe in user_roles
- Voegt entry toe aan sales_team
- Retourneert temp_password

### `sales-assistant`
- Haalt top 50 actieve leads + laatste 100 activiteiten op
- Stuurt naar Lovable AI gateway (google/gemini-3-flash-preview)
- Retourneert 3-5 gestructureerde tips

---

## Stap 3: Frontend — Pagina's en routing

### Nieuwe routes in SubdomainRouter:
- `/crm/login` → CRM login pagina
- `/crm` → CRM dashboard (beveiligd, vereist `platform_admin` of `sales` rol)

### Nieuwe pagina's:
- **`src/pages/CrmLogin.tsx`** — email/wachtwoord login, redirect naar `/crm`
- **`src/pages/CrmDashboard.tsx`** — hoofdpagina met tabs

---

## Stap 4: Frontend — CRM componenten

### Layout & navigatie:
- **`CrmLayout.tsx`** — sidebar/header met 3 tabs: Dashboard, Leads, Settings

### Dashboard tab:
- **8 KPI-kaarten**: Nieuw vandaag, Warm leads, Hot leads, Demo's gepland, Klanten (won), Conversie %, Pipeline waarde, Follow-ups
- **FollowUpWidget** — urgente follow-ups
- **AI Sales Assistant** — tips via edge function
- **ConversionAnalytics** — conversie per bron
- **SalesLeaderboard** — ranking met score-formule en levels

### Pipeline tab (Kanban):
- **KanbanBoard.tsx** — 7 hoofdkolommen + inklapbare "Verloren" kolom
- **Drag & drop** met `@hello-pangea/dnd`
- **PipelineCard.tsx** — lead-kaart met score, urgentie, quick actions
- Auto follow-up bij statuswijziging
- **DemoScheduleDialog** — opent bij drag naar "Demo ingepland"
- Kolom-headers met count, gem. score, totale waarde

### Lead formulier:
- **LeadFormDialog.tsx** — aanmaken/bewerken van leads
- Activity timeline bij bewerken
- Verwijderoptie

### Overige dialogen:
- **QuickNoteDialog.tsx** — snelle notitie toevoegen
- **CsvImportDialog.tsx** — CSV upload met auto-mapping, preview, batch insert

### Filters:
- **PipelineFilters.tsx** — bron, score, stad, follow-up, website

### Settings tab (alleen admin):
- **SalesTeamSettings.tsx** — team beheer, uitnodigingsdialoog met WhatsApp

---

## Stap 5: Utilities

- **`fetchAllRows`** — automatische paginatie voorbij 1000-rij limiet
- **`logActivity`** — centrale activiteiten-logging
- **`formatCount`** — "1000+" weergave

---

## Packages

- `@hello-pangea/dnd` (drag & drop voor Kanban)

De overige packages (date-fns, sonner, lucide-react, shadcn/ui) zijn al aanwezig.

---

## Technische details

- De bestaande `has_role` functie wordt hergebruikt; `platform_admin` = admin-toegang voor CRM
- Alle UI-teksten in het Nederlands
- Score kleuren: Hot (rood, 70+), Warm (oranje, 40-69), Cold (grijs, <40)
- Kanban kolommen 240px breed, horizontaal scrollbaar
- KPI grid: 2 kolommen mobiel, 4 desktop
- Quick actions op kaarten zichtbaar op hover

