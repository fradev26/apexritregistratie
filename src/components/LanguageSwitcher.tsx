import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Globe } from 'lucide-react';
import { supportedLanguages, changeLanguage, getCurrentLanguage } from '@/i18n';

interface LanguageSwitcherProps {
  variant?: 'default' | 'ghost' | 'outline';
  showLabel?: boolean;
  className?: string;
}

export function LanguageSwitcher({ 
  variant = 'ghost', 
  showLabel = false,
  className = '' 
}: LanguageSwitcherProps) {
  const { i18n } = useTranslation();
  const currentLang = getCurrentLanguage();
  const currentLanguage = supportedLanguages.find(l => l.code === currentLang);

  const handleLanguageChange = (langCode: string) => {
    changeLanguage(langCode as typeof supportedLanguages[number]['code']);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant={variant} 
          size={showLabel ? 'default' : 'icon'}
          className={className}
          aria-label="Taal wijzigen / Change language / Changer de langue"
        >
          <Globe className="h-4 w-4" />
          {showLabel && (
            <span className="ml-2">
              {currentLanguage?.flag} {currentLanguage?.name}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {supportedLanguages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => handleLanguageChange(lang.code)}
            className={i18n.language === lang.code ? 'bg-accent' : ''}
          >
            <span className="mr-2">{lang.flag}</span>
            {lang.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
