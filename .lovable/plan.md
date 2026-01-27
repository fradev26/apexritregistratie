

# Plan: Chauffeur Formulier - Van Dialog naar Drawer

## Probleem
Op mobiele apparaten wordt de popup-dialoog (Dialog) voor het toevoegen/bewerken van chauffeurs afgekapt door het toetsenbord. Gebruikers kunnen niet scrollen om alle velden te zien of de opslaan-knop te bereiken.

## Oplossing
Vervang de `Dialog` component door een `Drawer` component die van onderaf inschuift. De Drawer is beter geschikt voor mobiele formulieren omdat:
- Het schuift van onderaf in, wat beter samenwerkt met het mobiele toetsenbord
- De inhoud is automatisch scrollbaar
- Gebruikers kunnen eenvoudig wegvegen om te sluiten

## Wijzigingen

### Bestand: `src/components/manager/dialogs/DriverFormDialog.tsx`

**Huidige imports vervangen:**
```typescript
// Verwijder:
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// Toevoegen:
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
```

**Component structuur aanpassen:**
```typescript
return (
  <Drawer open={open} onOpenChange={onClose}>
    <DrawerContent className="max-h-[85vh]">
      <DrawerHeader>
        <DrawerTitle>
          {driver ? t('manager.personnel.editDriver') : t('manager.personnel.newDriver')}
        </DrawerTitle>
      </DrawerHeader>
      
      <ScrollArea className="px-4 pb-4 max-h-[calc(85vh-80px)]">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Bestaande form velden blijven hetzelfde */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t('manager.personnel.name')} *</Label>
              <Input ... />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">{t('manager.personnel.email')} *</Label>
              <Input ... />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pass">{t('manager.personnel.driverPass')} *</Label>
              <Input ... />
            </div>
          </div>

          <Button type="submit" disabled={isSaving} className="w-full">
            {isSaving ? t('common.saving') : t('common.save')}
          </Button>
        </form>
      </ScrollArea>
    </DrawerContent>
  </Drawer>
);
```

## Visuele Verandering

```text
┌─────────────────────────────────────────────────────────────────┐
│  VOOR (Dialog - problematisch op mobiel)                        │
│                                                                 │
│     ┌─────────────────────────┐                                 │
│     │ Nieuwe Chauffeur    X   │  ← Gecentreerd, vaste positie   │
│     │                         │                                 │
│     │ Naam *                  │                                 │
│     │ ┌─────────────────────┐ │                                 │
│     │ │                     │ │                                 │
│     │ └─────────────────────┘ │                                 │
│     │                         │                                 │
│     │ E-mail *      [TOETSENBORD BLOKKEERT DIT]                │
│     │ ...                     │                                 │
│     └─────────────────────────┘                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  NA (Drawer - mobiel-vriendelijk)                               │
│                                                                 │
│  ┌─────────────────────────────┐                                │
│  │ [achtergrond vervaagd]     │                                │
│  │                             │                                │
│  │                             │                                │
│  ├─────────────────────────────┤ ← Schuift van onderaf in      │
│  │ ────── (drag handle) ────── │                                │
│  │                             │                                │
│  │ Nieuwe Chauffeur           │                                │
│  │                             │                                │
│  │ Naam *                      │  ← ScrollArea maakt            │
│  │ ┌─────────────────────────┐ │    scrollen mogelijk           │
│  │ │                         │ │                                │
│  │ └─────────────────────────┘ │                                │
│  │                             │                                │
│  │ [Opslaan]                   │                                │
│  └─────────────────────────────┘                                │
└─────────────────────────────────────────────────────────────────┘
```

## Voordelen van Drawer

| Eigenschap | Dialog | Drawer |
|------------|--------|--------|
| Mobiel toetsenbord | Blokkeert content | Schuift mee omhoog |
| Scrollen | Beperkt | Volledig scrollbaar |
| Sluiten | Alleen X knop | Wegvegen of X |
| Positie | Gecentreerd | Van onderaf |
| Touch-vriendelijk | Nee | Ja |

## Bestanden die worden gewijzigd

| Bestand | Wijziging |
|---------|-----------|
| `src/components/manager/dialogs/DriverFormDialog.tsx` | Dialog → Drawer vervangen met ScrollArea |

