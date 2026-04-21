

# Inline bedrijfsgegevens bewerken in Notities-tab

Sales kan vanaf de Notities-tab direct lead-gegevens corrigeren onder de notitielijst — zonder naar de Pipeline te springen.

## Wat we bouwen

### Nieuwe component: `LeadDetailsEditor.tsx`
Geplaatst onder `LeadNoteEditor` in `LeadNotesList.tsx`, binnen het rechter paneel.

**Read-only view (default)**
- Compacte kaart met alle velden in 2 kolommen
- Per veld label + waarde; lege velden tonen "—" in muted kleur
- Rechtsboven: "Bewerken"-knop (Pencil icon)
- Footer: "Laatst aangepast: {datum}" (uit `pipeline_leads.updated_at`)
- Copy-knop naast telefoon en email (clipboard + toast)
- Highlight: ontbrekende kernvelden (telefoon/email/website) krijgen subtiel oranje randje

**Edit mode**
- Klik "Bewerken" → form rendert met dezelfde grid, auto-focus op `company`
- Velden: `company`, `contact_name`, `phone`, `email`, `website`, `street`, `house_number`, `postcode`, `city`, `notes`
- Validatie via zod (client-side):
  - `company` verplicht, max 200
  - `email` optioneel, valid email, max 255
  - `phone` optioneel, regex `^[\d\s+()\-]{6,20}$`
  - `website` optioneel, valid URL of leeg
- Footer-rij: "Opslaan" (primary) + "Annuleren" (ghost)
- Dirty-detectie: bij Annuleren met wijzigingen → confirm dialog
- "Opslaan" disabled als geen wijzigingen of validatie-fout

**Permissions**
- Hergebruik bestaande RLS: `is_sales_with_access` regelt UPDATE op `pipeline_leads`
- UI-zijde: "Bewerken"-knop verborgen als update-poging niet toegestaan. We detecteren dit door bij mount één test te doen via `assigned_to`-vergelijking met huidige sales user (uit `sales_team`); admins zien de knop altijd
- Bij forbidden update (RLS error) tonen we toast "Je hebt geen rechten om deze lead te bewerken"

### Optimistic update flow

```text
1. User klikt Opslaan
2. setSaving(true) + optimistic merge in lokale state
3. supabase.update(...).eq('id', leadId).select().single()
4a. Success → toast "Opgeslagen", isEditing=false, propageer naar parent
4b. Error → revert lokale state, toast error, blijf in edit mode
```

Geen full refetch. `LeadNotesList` krijgt callback `onLeadUpdated(updatedLead)` om de lead in zijn `leads` array te patchen, zodat de zijbalk-naam direct meeverandert.

### Wijzigingen in bestaande bestanden

**`src/components/crm/notes/LeadNotesList.tsx`**
- Voeg `<LeadDetailsEditor lead={selected} onUpdated={handleLeadUpdated} />` toe onder `<LeadNoteEditor>`
- Implementeer `handleLeadUpdated` die de lead in `leads` array patcht (geen reload)
- Bewaar `isEditing`-state in `LeadDetailsEditor` zelf, maar exposeer "dirty" via een `beforeunload`-listener om accidentele tab-close te waarschuwen

**`src/lib/crm-notes.ts`** (mini uitbreiding)
- `updateLeadDetails(leadId, patch)` → wrapper rond `supabase.from('pipeline_leads').update(patch).eq('id', leadId).select().maybeSingle()`
- Returnt de geüpdate lead of throwt op RLS-fout

### Geen database-wijzigingen nodig
Alle velden bestaan al op `pipeline_leads`. RLS-policy "Sales can update accessible leads" via `is_sales_with_access` regelt autorisatie correct.

## Technische details

- **Form lib**: lichtgewicht `useState`-gebaseerd form (consistent met rest van CRM, geen react-hook-form overhead voor 10 velden)
- **Validatie**: inline zod schema, errors per veld onder input
- **Dirty detection**: `JSON.stringify(values) !== JSON.stringify(initialValues)`
- **Toast**: sonner (`toast.success` / `toast.error`)
- **Icons**: `Pencil`, `Save`, `X`, `Copy`, `ExternalLink`, `AlertCircle` uit lucide-react
- **Layout**: `Card` van shadcn met `CardHeader` (titel + edit knop) en `CardContent` (grid)

## Bestanden

**Nieuw**
- `src/components/crm/notes/LeadDetailsEditor.tsx`

**Gewijzigd**
- `src/components/crm/notes/LeadNotesList.tsx` — render editor + lead-patch callback
- `src/lib/crm-notes.ts` — `updateLeadDetails` helper

## Aannames
- "BTW/KBO" velden bestaan niet op `pipeline_leads` (alleen op `companies`); we laten ze weg om scope te beperken. Als nodig later toe te voegen via migratie.
- "Open in detailpagina" knop laten we vallen — Notities IS de detailpagina nu.
- Geen autosave (debounced) — Save-knop is voorspelbaarder voor sales en voorkomt race-conditions met RLS-failures.

