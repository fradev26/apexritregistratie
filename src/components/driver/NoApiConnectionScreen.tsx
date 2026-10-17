import { useTranslation } from 'react-i18next';
import { openExternal } from "@/lib/native";
import { Plug, LogOut, MessageCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

const WHATSAPP_NUMBER = "32468350640";

interface NoApiConnectionScreenProps {
  onLogout: () => void;
  onRetry?: () => void;
  companyName?: string;
}

export function NoApiConnectionScreen({ onLogout, onRetry, companyName }: NoApiConnectionScreenProps) {
  const { t } = useTranslation();

  const handleWhatsAppClick = () => {
    const message = t('driver.noApiScreen.whatsappMessage');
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
          <div className="w-20 h-20 rounded-full bg-warning/10 flex items-center justify-center mb-6">
            <Plug className="h-10 w-10 text-warning" />
          </div>
          <h2 className="text-xl font-semibold mb-3">
            {t('driver.noApiScreen.title')}
          </h2>
          <p className="text-muted-foreground mb-4">
            {t('driver.noApiScreen.description')}
          </p>
          {companyName && (
            <p className="text-sm text-muted-foreground mb-8">
              {t('driver.noApiScreen.company')}: <span className="font-medium">{companyName}</span>
            </p>
          )}
          
          <div className="flex flex-col gap-3 w-full">
            {onRetry && (
              <Button 
                onClick={onRetry}
                variant="default"
                className="gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                {t('common.retry', 'Opnieuw proberen')}
              </Button>
            )}
            
            <Button 
              onClick={handleWhatsAppClick}
              className="gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white"
            >
              <MessageCircle className="h-4 w-4" />
              {t('driver.noApiScreen.whatsappButton')}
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
