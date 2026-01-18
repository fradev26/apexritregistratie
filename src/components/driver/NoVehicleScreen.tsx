import { Car, LogOut, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

const WHATSAPP_NUMBER = "32470000000"; // Replace with actual Belgian number
const SUPPORT_MESSAGE = "Hallo! Ik ben chauffeur en heb nog geen voertuig toegewezen gekregen. Kunnen jullie mijn manager helpen?";

interface NoVehicleScreenProps {
  onLogout: () => void;
}

export function NoVehicleScreen({ onLogout }: NoVehicleScreenProps) {
  const handleWhatsAppClick = () => {
    const encodedMessage = encodeURIComponent(SUPPORT_MESSAGE);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`, "_blank");
  };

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
        
        <div className="flex flex-col gap-3 w-full">
          <Button 
            onClick={handleWhatsAppClick}
            className="gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white"
          >
            <MessageCircle className="h-4 w-4" />
            Contact Support via WhatsApp
          </Button>
          
          <Button variant="outline" onClick={onLogout} className="gap-2">
            <LogOut className="h-4 w-4" />
            Uitloggen
          </Button>
        </div>
      </div>
    </div>
  );
}