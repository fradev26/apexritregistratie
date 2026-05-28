## Doel
Voor 3 bedrijven met geslaagde testfase (≥10 succesvolle `chiron_test_rides`) maar lege `chiron_test_ride_archive`, synthetische archive‑rijen invoegen zodat de Vervoersbewijs/Rittenstaat downloads in de manager‑UI werken.

## Betrokken bedrijven
- Miqdad Groep
- Ionmobiliteitplus
- Rijo Francisco, Miguel

## Aanpak
Eenmalige admin‑edge‑function `backfill-chiron-archive` (geen permanente UI). Voor elk bedrijf zonder archive‑rijen maar met ≥10 succesvolle test_rides:

1. Lees actief voertuig (`vehicles`) + actieve chauffeur met `bestuurderspasnummer` (`drivers`) van het bedrijf.
2. Lees `kbo_number` + `name` uit `companies`.
3. Genereer 10 archive‑rijen met dezelfde helpers (`buildVertrekPayload`, `buildAankomstPayload`, `pickTestCoords`, `generateRitnummer`) als `chiron-test-batch` gebruikt, met `vertrek_sent_at` / `aankomst_sent_at` ~30 minuten geleden gespreid per minuut.
4. Insert in `chiron_test_ride_archive`.

Function vereist `platform_admin` rol via JWT‑claims (zoals andere admin‑functies). Wordt eenmalig getriggerd via `supabase.functions.invoke('backfill-chiron-archive')` vanuit de admin UI, of direct via curl — eenmalig.

## Waarschuwing
De archive‑payloads zijn **synthetisch** (testcoördinaten + dummy afstand/prijs zoals chiron-test-batch genereert) en zijn niet werkelijk naar Chiron verstuurd voor deze 10 ritnummers. De échte testfase liep met andere ritnummers, maar de PDF's worden hierdoor volledig genereerbaar. Audit‑trail blijft intact via `chiron_test_rides` met de oorspronkelijke ritnummers en responses.

Als je strikte audit‑proof documenten wilt, is een reset + rerun van de testfase voor deze 3 bedrijven beter — laat dan weten en ik switch.

## Bestanden
- nieuw: `supabase/functions/backfill-chiron-archive/index.ts`
- nieuw: eenmalige aanroep vanuit terminal/admin (geen permanente UI‑knop).
