Verwijder elke vermelding van het telefoonnummer uit de chatbot.

## Wijzigingen in `supabase/functions/onboarding-chat/index.ts`

1. **Regel 14-17** — `CONTACTGEGEVENS`: telefoonregel weghalen, enkel e-mail + website behouden.
2. **Regel 30** — Bevestigingstekst na tool-call: `0468 35 06 40 /` schrappen, enkel `taxi@frades.be` overhouden.
3. **Regel 34** — Stijl-instructie: telefoonnummer uit de fallback-zin halen.
4. **Toevoegen aan system prompt** — expliciete regel: *"Geef NOOIT een telefoonnummer. Wij bieden geen telefonische support; verwijs steeds naar taxi@frades.be of de chat zelf."*

Geen wijzigingen aan UI, e-mailtemplates of andere bestanden — de chatbot leert het nummer enkel uit deze prompt.
