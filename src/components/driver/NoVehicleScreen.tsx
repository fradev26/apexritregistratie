import { Car, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NoVehicleScreenProps {
  onLogout: () => void;
}

export function NoVehicleScreen({ onLogout }: NoVehicleScreenProps) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6">
      <div className="flex flex-col items-center text-center max-w-sm">
        <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6">
          <Car className="h-10 w-10 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold mb-3">Geen Voertuig Toegewezen</h2>
        <p className="text-muted-foreground mb-8">
          Er is momenteel geen voertuig aan u toegewezen. 
          Neem contact op met uw manager om een voertuig te laten toewijzen voordat u ritten kunt starten.
        </p>
        <Button variant="outline" onClick={onLogout} className="gap-2">
          <LogOut className="h-4 w-4" />
          Uitloggen
        </Button>
      </div>
    </div>
  );
}