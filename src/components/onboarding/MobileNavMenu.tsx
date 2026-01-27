import { X, LayoutDashboard, Car } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

interface MobileNavMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onScrollToSection: (sectionId: string) => void;
}

const MobileNavMenu = ({ isOpen, onClose, onScrollToSection }: MobileNavMenuProps) => {
  const { t } = useTranslation();

  const handleNavClick = (sectionId: string) => {
    onScrollToSection(sectionId);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-background/98 backdrop-blur-sm">
      <div className="flex flex-col h-full p-6 pt-safe">
        {/* Header with close button */}
        <div className="flex items-center justify-between mb-8">
          <span className="font-bold text-xl text-foreground">Menu</span>
          <button
            onClick={onClose}
            className="p-3 -mr-3 hover:bg-muted rounded-lg transition-colors"
            aria-label="Close menu"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-2">
          <button
            onClick={() => handleNavClick('how-it-works')}
            className="w-full text-left py-4 px-4 text-lg font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
          >
            {t('navbar.howItWorks')}
          </button>
          <button
            onClick={() => handleNavClick('pricing')}
            className="w-full text-left py-4 px-4 text-lg font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
          >
            {t('navbar.pricing')}
          </button>
          <button
            onClick={() => handleNavClick('faq')}
            className="w-full text-left py-4 px-4 text-lg font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
          >
            {t('navbar.faq')}
          </button>
          <Link
            to="/contact"
            onClick={onClose}
            className="block w-full py-4 px-4 text-lg font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
          >
            {t('navbar.contact')}
          </Link>
        </nav>

        {/* Login buttons */}
        <div className="space-y-3 pt-6 border-t border-border">
          <p className="text-sm text-muted-foreground mb-3">{t('navbar.login')}</p>
          <Link to="/manager" onClick={onClose}>
            <Button variant="outline" className="w-full justify-start gap-3 h-14 text-base">
              <LayoutDashboard className="w-5 h-5" />
              {t('navbar.managerLogin')}
            </Button>
          </Link>
          <Link to="/driver" onClick={onClose}>
            <Button variant="outline" className="w-full justify-start gap-3 h-14 text-base">
              <Car className="w-5 h-5" />
              {t('navbar.driverLogin')}
            </Button>
          </Link>
        </div>

        {/* Language switcher */}
        <div className="pt-6 flex justify-center">
          <LanguageSwitcher variant="outline" showLabel />
        </div>
      </div>
    </div>
  );
};

export default MobileNavMenu;
