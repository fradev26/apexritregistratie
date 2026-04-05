

## Plan: Session timeout uitschakelen tijdens actieve rit

### Probleem
De sessie-timeout (30 min inactiviteit) logt chauffeurs uit terwijl ze een actieve rit hebben. Chauffeurs raken hun telefoon niet aan tijdens het rijden, waardoor de timeout afgaat, localStorage wordt gewist, en de rit als "zombie" in de database achterblijft.

### Oplossing
Pas de `SessionTimeoutProvider` aan zodat de timeout wordt **uitgeschakeld wanneer er een actieve rit in localStorage staat**.

### Wijzigingen

**`src/components/SessionTimeoutProvider.tsx`**
- Lees de `apex_active_trip` key uit localStorage
- Luister naar `storage` events zodat wijzigingen in de trip-state direct worden opgepikt
- Wanneer er een actieve trip is: `enabled = false` → geen timeout, geen uitloggen
- Wanneer de rit eindigt (localStorage wordt geleegd): timeout wordt weer actief

Dit is de simpelste en meest betrouwbare aanpak:
- Geen wijzigingen nodig in `useActiveTrip` of `useSessionTimeout`
- Werkt onafhankelijk van welk scherm de chauffeur op zit
- Geen extra props of context nodig

### Technische details
- Check `localStorage.getItem('apex_active_trip')` bij mount en bij elke `storage` event
- Gebruik een `useState<boolean>` die `hasActiveTrip` bijhoudt
- Geef `enabled: !!user && !hasActiveTrip` door aan `useSessionTimeout`

