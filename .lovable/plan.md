

# Plan: API Insights sub-tab toevoegen aan Monitoring

## Wat wordt gebouwd

Een derde sub-tab "API Insights" binnen de bestaande MonitoringTab, die een overzicht geeft van alle Chiron API-activiteit per bedrijf met visuele statusindicatoren.

## Databronnen

Twee bestaande tabellen, geen database-wijzigingen nodig:

- **`rides`** — bevat `chiron_status` (vertrek/aankomst), `is_error`, `company_id`, `created_at`
- **`chiron_test_rides`** — bevat `status`, `success`, `error_message`, `chiron_response`, `company_id`

## UI-ontwerp

### Stat cards (bovenaan, 4 kaarten)
- Ritten vandaag (aankomst, geen error)
- Actieve ritten (vertrek, geen error)
- Fouten (is_error = true, laatste 7 dagen)
- Vastzittende ritten (vertrek > 4 uur geleden, geen error)

### Tabel: Recente API-activiteit (laatste 100 rides)
Kolommen: Ritnummer | Bedrijf | Chauffeur | Status | Tijdstip | Duur

**Visuele status-badges:**
- Groen (`bg-green-500/10 text-green-600`): aankomst, geen error — "Voltooid"
- Blauw (`bg-blue-500/10 text-blue-600`): vertrek, geen error — "Onderweg"
- Rood (`bg-red-500/10 text-red-600`): is_error = true — "Fout"
- Oranje (`bg-orange-500/10 text-orange-600`): vertrek > 4u — "Vastgelopen"

### Tabel: Recente testrit-fouten (chiron_test_rides met success=false)
Kolommen: Bedrijf | Ritnummer | Foutmelding | Chiron Response (expandable) | Tijdstip

## Technische wijzigingen

| Bestand | Actie |
|---|---|
| `src/components/admin/tabs/ApiInsightsTab.tsx` | **Nieuw** — component met stat cards + 2 tabellen |
| `src/components/admin/tabs/MonitoringTab.tsx` | Sub-tab "API Insights" toevoegen met `Plug` icoon |

### Data-query in ApiInsightsTab

```typescript
// Recente rides met bedrijf + chauffeur info
const { data: recentRides } = useQuery({
  queryKey: ['admin-api-rides'],
  queryFn: async () => {
    const { data } = await supabase
      .from('rides')
      .select('id, ritnummer, chiron_status, is_error, start_time, end_time, created_at, companies(name), drivers(name)')
      .order('created_at', { ascending: false })
      .limit(100);
    return data;
  }
});

// Mislukte testritten
const { data: failedTests } = useQuery({
  queryKey: ['admin-failed-test-rides'],
  queryFn: async () => {
    const { data } = await supabase
      .from('chiron_test_rides')
      .select('id, ritnummer, status, error_message, chiron_response, created_at, companies(name)')
      .eq('success', false)
      .order('created_at', { ascending: false })
      .limit(50);
    return data;
  }
});
```

### MonitoringTab update
Voeg een derde TabsTrigger en TabsContent toe met `value="api"`.

