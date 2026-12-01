import { useTranslation } from 'react-i18next';
import { openExternal } from "@/lib/native";
import { Car, LogOut, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

const WHATSAPP_NUMBER = "32468355064";

interface NoVehicleScreenProps {
  onLogout: () => void;
}

export function NoVehicleScreen({ onLogout }: NoVehicleScreenProps) {
  const { t } = useTranslation();

  const handleWhatsAppClick = () => {
    const message = t('driver.noVehicleScreen.whatsappMessage');
    const encodedMessage = encodeURIComponent(message);
    void openExternal(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header with LanguageSwitcher */}
      <header className="flex items-center justify-end p-4 pt-safe">
        <LanguageSwitcher />
      </header>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center text-center max-w-sm">
          <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6">
            <Car className="h-10 w-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-3">
            {t('driver.noVehicleScreen.title')}
          </h2>
          <p className="text-muted-foreground mb-8">
            {t('driver.noVehicleScreen.description')}
          </p>
          
          <div className="flex flex-col gap-3 w-full">
            <Button 
              onClick={handleWhatsAppClick}
              className="gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white"
            >
              <MessageCircle className="h-4 w-4" />
              {t('driver.noVehicleScreen.whatsappButton')}
            </Button>
            
            <Button variant="outline" onClick={onLogout} className="gap-2">
              <LogOut className="h-4 w-4" />
              {t('common.logout')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}