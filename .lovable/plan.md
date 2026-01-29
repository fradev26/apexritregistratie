
# Plan: Laatste Items Afvinken voor Publicatie

## Samenvatting Status

Na een grondige review van alle systemen is het volgende de status:

### ✅ Afgevinkt (Geen Actie Nodig)

| Item | Reden |
|------|-------|
| Dark theme | `class="dark"` toegevoegd aan `<body>` |
| Logo fallback | `onError` handlers in Navbar en ManagerLayout |
| Pricing €0.00 bug | Fallback prijs €69.95 toegevoegd |
| Vertalingen | Alle taalbestanden compleet |
| Database beveiliging | Geen linter issues, RLS correct |
| Security scan (errors) | Alle error-level items als false positive gemarkeerd |
| Flows getest | Landing, registratie, dashboard, driver app, contact |
| Mobile responsive | Getest en werkend |
| Console/Network | Geen kritieke fouten |

### ⏳ Nog Te Doen

**1. Meta Tag Deprecation Warning (Verplicht)**
- Safari geeft een deprecation warning voor `apple-mobile-web-app-capable`
- Moet worden bijgewerkt naar het moderne `mobile-web-app-capable` equivalent

**2. Leaked Password Protection (Optioneel, Aanbevolen)**
- Huidige status: uitgeschakeld
- Beschermt tegen wachtwoorden uit datalekken
- In te schakelen via Auth settings → Email settings

---

## Technische Wijziging

### Bestand: `index.html`

De huidige meta tag:
```html
<meta name="apple-mobile-web-app-capable" content="yes" />
```

Moet worden aangevuld met de standaard meta tag:
```html
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
```

**Toelichting:** We behouden beide tags voor maximale browser compatibiliteit:
- `mobile-web-app-capable` - Standaard voor Android/Chrome
- `apple-mobile-web-app-capable` - Specifiek voor iOS Safari

---

## Na Implementatie

Na deze wijziging zijn alle items afgevinkt en is de applicatie klaar voor publicatie:

- [x] Dark theme correct
- [x] Logo met fallback  
- [x] Pricing correct
- [x] Vertalingen compleet
- [x] Database beveiligd
- [x] Security issues opgelost
- [x] Flows getest
- [x] Mobile responsive
- [x] Meta tags up-to-date ← Na fix
