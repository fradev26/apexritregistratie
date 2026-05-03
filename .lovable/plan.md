## Doel
Embed-snippet volledig weghalen uit de manager UI. Publieke booking-link en huisstijl-functionaliteit blijven intact.

## Wijziging (1 bestand)

**`src/components/manager/tabs/ManagerBookingLinkTab.tsx`**

Verwijderen:
- De volledige `<div className="space-y-2">` block met label "Embed-snippet", `<Textarea value={embed} ...>` en de "Snippet kopiëren" `<Button>`.
- De lokale variabele `embed` (iframe HTML string).
- Ongebruikte imports: `Textarea` (alleen daar gebruikt). `Copy` blijft (nog gebruikt door booking-link copy knop).
- Vertaalreferenties `managerBookingLink.embedSnippet`, `managerBookingLink.copySnippet`, `managerBookingLink.snippetLabel`, `managerBookingLink.iframeTitle` worden niet meer gebruikt — laten staan in i18n bestanden (geen breaking change), niet verwijderen om vertaalbestanden niet onnodig aan te raken.

Behouden:
- Public booking link sectie (URL, copy, open-in-new-tab).
- Enable/disable switch + opslaan knop.
- `WebsiteLeadCta` (lead-sectie) — staat al direct onder de booking-card en blijft daar; door verwijderen van embed-block komt lead-sectie nu direct onder de publieke booking-link, conform wens.
- Huisstijl-card en preview-iframe (preview is geen embed-snippet, is live preview en blijft).
- `previewKey` state (nog gebruikt door preview-iframe en branding refresh).

## Backend / data
Geen database velden voor embed bestaan (snippet werd client-side opgebouwd uit `booking_slug`). Niets te migreren of op te schonen. `booking_slug` en `booking_enabled` blijven volledig in gebruik.

## Edge cases
- Geen overige imports van `WebsiteLeadCta` of embed-helpers elders → grep bevestigt geen externe afhankelijkheid.
- Geen runtime fout: `embed` was alleen lokaal gebruikt.
- Layout blijft clean: spacing tussen booking-card en lead-card is reeds via `space-y-6` op container.

## Output samenvatting (post-implementatie)
- Verwijderd: embed-snippet UI block in `ManagerBookingLinkTab.tsx` (textarea + copy-knop + label).
- Backend: geen velden bestonden of werden gewijzigd.
- Dependencies opgeschoond: `Textarea` import en lokale `embed` variabele.
