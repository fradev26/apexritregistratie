## Doel
"Chauffeur app" toevoegen aan het Starter-pakket in de prijzensectie (NL, EN, FR), zodat het duidelijk is dat de chauffeursapp bij álle pakketten inbegrepen is.

## Wijziging
In `src/i18n/locales/{nl,en,fr}.json`, in `pricing.plans.starter.features`, "Chauffeur app" toevoegen (op dezelfde positie als bij de andere plannen — tussen "Volledig dashboard" en "Geen verborgen kosten").

Voorbeeld (NL):
```
"features": [
  "Onbeperkt chauffeurs inbegrepen",
  "Automatische Chiron sync",
  "Volledig dashboard",
  "Chauffeur app",
  "Geen verborgen kosten",
  "Email support"
]
```
Zelfde toevoeging in `en.json` ("Driver app") en `fr.json` ("Application chauffeur", exacte vertaling afstemmen op bestaande term in die file).

Geen code- of prijslogica-wijzigingen — alleen vertaalstrings.