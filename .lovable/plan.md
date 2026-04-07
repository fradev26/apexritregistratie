

# Plan: "Recensies" tab omvormen naar "Help" tab

## Wat wordt gebouwd

De "Recensies" tab in het Admin Dashboard wordt vervangen door een "Help" tab. Dit wordt een support-centrum met twee lagen:

1. **AI-chatbot**: Managers kunnen via hun bestaande chat-widget hulpvragen stellen en krijgen automatisch AI-antwoorden (dit werkt al)
2. **Admin overzicht**: De admin ziet alle gesprekken van alle bedrijven, kan ze lezen en handmatig antwoorden

## Nieuwe "Help" tab UI

### Layout (twee kolommen)

```text
+----------------------------+------------------------------------+
| Gesprekken                 | Conversatie: Taxibedrijf Peeters   |
|                            |                                    |
| [Zoeken...]                | [Manager] Hoe voeg ik een voertuig |
|                            | toe?                               |
| > Taxibedrijf Peeters (3)  | [AI] Ga naar het Vloot-tabblad...  |
|   Laatste: 2 min geleden   |                                    |
|                            | [Admin] Ik heb dit ook voor u...   |
| > ABC Taxi (1)             |                                    |
|   Laatste: 1 uur geleden   |                                    |
|                            | +--------------------------------+ |
|                            | | Typ uw antwoord...        [>]  | |
|                            | +--------------------------------+ |
+----------------------------+------------------------------------+
```

### Elementen
- **Linker paneel**: Lijst van bedrijven met chat-activiteit, gesorteerd op recentste bericht. Badge met ongelezen/totaal berichten count.
- **Rechter paneel**: Volledige conversatie met visueel onderscheid tussen manager (blauw), AI (grijs), en admin (groen) berichten.
- **Admin reply**: Tekstveld onderaan waarmee de admin direct kan antwoorden. Deze berichten worden opgeslagen als `role: 'admin'` in `chat_messages`.

### Stat cards (bovenaan)
- Actieve gesprekken (bedrijven met berichten laatste 7 dagen)
- Onbeantwoord (laatste bericht is van een manager, geen AI/admin antwoord)
- Totaal berichten vandaag

## Database-wijzigingen

### Migratie: RLS policy toevoegen
De `chat_messages` tabel mist een INSERT policy voor platform_admin. Toevoegen:

```sql
CREATE POLICY "Platform admins can insert chat messages"
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));
```

Geen schema-wijzigingen nodig. Het `role` veld is al `text`, dus `'admin'` als waarde werkt direct.

## Technische wijzigingen

| Bestand | Actie |
|---|---|
| `src/components/admin/tabs/AdminHelpTab.tsx` | **Nieuw** — Help tab met conversatie-overzicht en reply-functionaliteit |
| `src/components/admin/AdminLayout.tsx` | "Recensies" tab vervangen door "Help" tab met `HelpCircle` icoon |
| DB migratie | INSERT policy voor platform_admin op `chat_messages` |

### Data-queries in AdminHelpTab

```typescript
// Alle chat berichten groeperen per bedrijf
const { data: messages } = useQuery({
  queryKey: ['admin-help-messages'],
  queryFn: async () => {
    const { data } = await supabase
      .from('chat_messages')
      .select('*, companies:company_id(name)')
      .order('created_at', { ascending: true });
    return data;
  }
});

// Groepeer client-side per company_id
// Toon lijst links, berichten rechts
```

### Admin reply
```typescript
// Admin stuurt bericht met role='admin'
await supabase.from('chat_messages').insert({
  company_id: selectedCompanyId,
  role: 'admin',
  content: replyText,
});
```

### Visueel onderscheid berichten
- `role === 'user'` (manager): Blauw accent, User icoon
- `role === 'assistant'` (AI): Grijs, Bot icoon
- `role === 'admin'` (admin): Groen accent, ShieldCheck icoon

## Wat er NIET verandert
- De bestaande chat-widget voor managers (`OnboardingChatPanel`) blijft exact hetzelfde
- De `onboarding-chat` edge function blijft ongewijzigd
- De `TestimonialsTab.tsx` en `useAdminTestimonials.ts` bestanden blijven bestaan (testimonials worden nog steeds op de publieke site getoond), maar zijn niet meer toegankelijk via de admin nav

