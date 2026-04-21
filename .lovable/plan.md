

# CRM Uitbreiding: Belblok & Notitiepagina

Twee nieuwe hoofdfeatures bovenop het bestaande CRM (`/crm`): een guided **Call Block** workflow voor sales-belrondes en een centrale **Lead Notes** pagina. Beide features delen een nieuw notitie-systeem en introduceren multi-category tagging op leads.

## Wat we bouwen

### 1. Database (migraties)

Vier nieuwe tabellen + één migratie van bestaande data.

**`lead_categories`** — beheerde categorieën (bv. "Antwerpen", "Premium", "Q1-target")
- `id, name, color, created_at`
- RLS: admin full access, sales SELECT-only

**`lead_category_assignments`** — many-to-many lead↔category
- `lead_id, category_id` (composite PK)
- RLS: volgt zichtbaarheid van `pipeline_leads` via `is_sales_with_access`

**`lead_notes`** — herbruikbare notities per lead
- `id, lead_id, created_by, note (text), created_at, updated_at`
- RLS: sales kunnen notities zien/maken voor leads waar ze toegang toe hebben; admin full access

**`call_block_sessions`** — opgeslagen belblok-sessies
- `id, created_by, scheduled_date, lead_ids (uuid[]), prep_notes (jsonb), call_results (jsonb), status ('prep'|'active'|'completed'), created_at, updated_at`
- RLS: sales zien enkel eigen sessies (`created_by = auth.uid()`); admin full access

**Backfill**: bestaande leads krijgen geen categorieën (er is geen huidige `category_id` kolom). De `category_ids` op het Lead-object wordt gewoon gehydrateerd uit `lead_category_assignments` — geen deprecation nodig.

### 2. Navigatie

`CrmLayout.tsx` krijgt twee extra tabs naast Dashboard / Leads / Instellingen:
- **Belblok** (`PhoneCall` icon)
- **Notities** (`StickyNote` icon)

### 3. Belblokpagina (`CrmCallBlockTab`)

**State machine** in één parent component (`CallBlock.tsx`):
```
idle → prep → active → completed
```

**Stap 1 — Agenda (NewBlockSheet)**
- Knop "Nieuw belblok" opent Sheet met:
  - Aantal leads dropdown: 5 / 10 / 20 / 30 / 40 / 50
  - Multi-select categorie-filter (chips, OR-logica via `Set<string>`)
  - Extra filters: status, score, follow-up urgentie
  - Auto-suggestie lijst (gesorteerd op score + follow-up urgentie)
  - Manual override: vink leads aan/uit
  - Optioneel: "Bulk planning" knop opent `BulkPlanningSheet` om meerdere blokken vooruit te plannen op datums
- "Start belblok" → maakt `call_block_sessions` record met `status='prep'`

**Stap 2 — Prep (CallBlockPrep)**
- Lijst van geselecteerde leads met per lead:
  - Bedrijfsinfo, website-knop (research)
  - Bestaande notities (uit `lead_notes`) read-only zichtbaar
  - Textarea "Prep-notitie voor vandaag" (opgeslagen in `session.prep_notes[lead_id]`)
- "Start belronde" → `status='active'`

**Stap 3 — Session (CallBlockSession)**
- Volledig scherm, één lead tegelijk (lineair gefocust)
- Linker paneel: lead-info, telefoon-knop (`tel:`), prep-notitie, alle historische notities
- Rechter paneel: outcome-buttons (Bereikt / Niet opgenomen / Niet geïnteresseerd / Demo geboekt / Callback) + textarea voor call-notitie
- Outcome wegschrijven naar `session.call_results[lead_id]` + automatisch `lead_notes` insert + `pipeline_leads` status/follow_up update via bestaande `updateLeadStatus` helper
- Vorige / Volgende navigatie + progress bar (3/10)
- Bij laatste lead → "Afronden"

**Stap 4 — Summary**
- Recap: aantal bereikt, demo's geboekt, no-answers, niet geïnteresseerd
- Lijst met opgemaakte follow-ups (aanpasbaar)
- "Sessie afsluiten" → `status='completed'`

**Persistence**: alle stappen schrijven realtime naar `call_block_sessions` zodat herladen geen data verliest.

### 4. Notitiepagina (`CrmNotesTab`)

- Linker kolom: zoekbare lijst van alle leads (gefilterd op categorieën + status)
- Rechter paneel bij geselecteerde lead:
  - Lead-header (bedrijf, contact, status badge)
  - Notitie-toevoegen textarea + "Opslaan" knop
  - Chronologische historiek van alle `lead_notes` (nieuwste boven), per item: auteur (uit `sales_team`), datum, edit/delete knop (eigen notities)
- Categorieën-beheer popover: chips toevoegen/verwijderen aan een lead
- Geen Call Block context — pure notitiebeheer

### 5. Gedeelde infrastructuur

**`src/lib/crm-notes.ts`**
- `fetchLeadNotes(leadId)`, `createNote(leadId, note)`, `updateNote(id, note)`, `deleteNote(id)`
- `fetchCategories()`, `assignCategory(leadId, categoryId)`, `removeCategory(leadId, categoryId)`

**`src/lib/crm-call-blocks.ts`**
- `createSession(payload)`, `updateSession(id, patch)`, `fetchActiveSession(userId)`, `completeSession(id)`
- Hydratatie helper die `lead_ids` resolved naar volledige lead-objecten + `category_ids`

**Lead-type uitbreiding**: `PipelineLead` krijgt optionele `category_ids?: string[]`, gehydrateerd via een aparte query (geen JOIN in fetchAllRows).

**Filters**: het bestaande `CrmPipelineTab` krijgt óók de nieuwe categorie-filter chips zodat categorieën consistent overal werken.

## Technische details

- **Auth**: hergebruik bestaande `has_role` en `is_sales_with_access`. Voor `call_block_sessions` enkel `created_by = auth.uid() OR has_role('platform_admin')`.
- **State management**: Call Block flow in een `useReducer` binnen `CallBlock.tsx`, geen externe lib nodig.
- **Routing**: alles binnen bestaande `<Tabs>` in `CrmLayout`, geen nieuwe routes.
- **UI primitives**: bestaande shadcn componenten (`Sheet`, `Dialog`, `Card`, `Badge`, `Textarea`, `Checkbox`, `Select`).
- **Realtime persistence**: na elke prep-notitie / call-result wordt `call_block_sessions` ge-`update`'d (debounced, 500ms).

## Bestandenoverzicht (nieuw)

```text
supabase/migrations/<ts>_crm_call_blocks_and_notes.sql
src/lib/crm-notes.ts
src/lib/crm-call-blocks.ts
src/components/crm/tabs/CrmCallBlockTab.tsx        // entry
src/components/crm/tabs/CrmNotesTab.tsx            // entry
src/components/crm/callblock/CallBlock.tsx         // state machine
src/components/crm/callblock/NewBlockSheet.tsx
src/components/crm/callblock/BulkPlanningSheet.tsx
src/components/crm/callblock/CallBlockPrep.tsx
src/components/crm/callblock/CallBlockSession.tsx
src/components/crm/callblock/CallBlockSummary.tsx
src/components/crm/notes/LeadNotesList.tsx
src/components/crm/notes/LeadNoteEditor.tsx
src/components/crm/shared/CategoryFilter.tsx       // multi-select chip filter
src/components/crm/shared/CategoryManager.tsx      // assign/remove on lead
```

## Bestanden gewijzigd
- `src/components/crm/CrmLayout.tsx` — twee extra tabs
- `src/components/crm/tabs/CrmPipelineTab.tsx` — categorie-filter integreren
- `src/components/crm/tabs/CrmSettingsTab.tsx` — categorieën-CRUD sectie (admin)

## Aannames
- Categorieën worden door admins beheerd in Instellingen (geen sales-CRUD).
- Eén actieve Call Block sessie per gebruiker tegelijk; oudere `prep`-sessies worden in een lijst getoond om te hervatten.
- Call-outcomes mappen 1-op-1 op bestaande pipeline-statussen via `updateLeadStatus`.

