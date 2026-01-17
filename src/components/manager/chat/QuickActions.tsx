import { Button } from '@/components/ui/button';

interface QuickActionsProps {
  currentTab?: string;
  onAction: (message: string) => void;
  disabled?: boolean;
}

const QUICK_ACTIONS: Record<string, Array<{ label: string; message: string }>> = {
  company: [
    { label: 'Welke gegevens heb ik nodig?', message: 'Welke bedrijfsgegevens moet ik invullen voor de registratie?' },
    { label: 'Exploitatievergunning uploaden', message: 'Hoe upload ik mijn exploitatievergunning?' },
  ],
  api: [
    { label: 'Waar vind ik mijn credentials?', message: 'Waar kan ik mijn Chiron API Client ID en Client Secret vinden?' },
    { label: 'Test vs Productie', message: 'Wat is het verschil tussen de test en productie omgeving?' },
    { label: 'Verbinding mislukt', message: 'Mijn API verbinding mislukt. Wat kan ik doen?' },
  ],
  subscription: [
    { label: 'Welk abonnement past bij mij?', message: 'Welk abonnement is het beste voor mijn bedrijf?' },
    { label: 'Kan ik later upgraden?', message: 'Kan ik later mijn abonnement wijzigen of upgraden?' },
  ],
  vehicles: [
    { label: 'Welke documenten nodig?', message: 'Welke documenten heb ik nodig voor mijn voertuigen?' },
    { label: 'Meerdere voertuigen toevoegen', message: 'Hoe voeg ik meerdere voertuigen toe?' },
  ],
  personnel: [
    { label: 'Chauffeursdocumenten', message: 'Welke documenten zijn vereist voor chauffeurs?' },
    { label: 'Logins aanmaken', message: 'Hoe maak ik logins aan voor mijn chauffeurs?' },
  ],
  assignments: [
    { label: 'Chauffeur toewijzen', message: 'Hoe wijs ik een chauffeur toe aan een voertuig?' },
  ],
  rides: [
    { label: 'Ritten bekijken', message: 'Hoe kan ik de geregistreerde ritten bekijken?' },
  ],
};

const DEFAULT_ACTIONS = [
  { label: 'Hoe werkt de onboarding?', message: 'Kun je uitleggen hoe de onboarding werkt?' },
  { label: 'Chiron API uitleg', message: 'Wat is de Chiron API en waarom heb ik die nodig?' },
  { label: 'Contact opnemen', message: 'Hoe kan ik contact opnemen met support?' },
];

export function QuickActions({ currentTab, onAction, disabled }: QuickActionsProps) {
  const actions = currentTab && QUICK_ACTIONS[currentTab] 
    ? QUICK_ACTIONS[currentTab] 
    : DEFAULT_ACTIONS;

  return (
    <div className="flex flex-wrap gap-2 p-3 border-t bg-muted/30">
      {actions.map((action, index) => (
        <Button
          key={index}
          variant="outline"
          size="sm"
          onClick={() => onAction(action.message)}
          disabled={disabled}
          className="text-xs h-7"
        >
          {action.label}
        </Button>
      ))}
    </div>
  );
}
