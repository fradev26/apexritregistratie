import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, LayoutDashboard, Car, LogIn, Menu, Shield, FileCheck, CheckCircle2, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useIsMobile } from "@/hooks/use-mobile";
import MobileNavMenu from "./MobileNavMenu";
import apexLogo from '@/assets/apex-logo.png';

interface NavbarProps {
  onScrollToSection: (sectionId: string) => void;
}

const Navbar = ({ onScrollToSection }: NavbarProps) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: t('navbar.howItWorks'), sectionId: 'how-it-works' },
    { label: t('navbar.pricing'), sectionId: 'pricing' },
    { label: t('navbar.faq'), sectionId: 'faq' },
    { label: t('navbar.knowledgeBase'), href: '/blog' },
    { label: t('navbar.contact'), href: '/contact' },
  ];

  return (
    <>
      <nav 
        className={`fixed top-0 left-0 right-0 z-40 pt-safe transition-all duration-300 ${
          isScrolled 
            ? 'bg-background/95 backdrop-blur-md border-b border-border/50 shadow-sm' 
            : 'bg-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2">
              <img 
                src={apexLogo} 
                alt="APEX Tracker" 
                className="h-8 w-8"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span className="font-bold text-lg text-foreground whitespace-nowrap">APEX Tracker</span>
            </Link>

            {/* Center Navigation - Hidden on mobile */}
            <div className="hidden md:flex items-center gap-6">
              {/* Chiron Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Chiron
                  <ChevronDown className="w-3 h-3" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56 bg-popover border border-border shadow-lg">
                  <DropdownMenuItem asChild>
                    <Link to="/chiron-taxi-software" className="flex items-center gap-2 cursor-pointer">
                      <Shield className="w-4 h-4" />
                      Chiron Taxi Software
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/chiron-ritregistratie" className="flex items-center gap-2 cursor-pointer">
                      <FileCheck className="w-4 h-4" />
                      Chiron Ritregistratie
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/chiron-ready-taxi" className="flex items-center gap-2 cursor-pointer">
                      <CheckCircle2 className="w-4 h-4" />
                      Chiron Ready Checklist
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/chiron-wetgeving" className="flex items-center gap-2 cursor-pointer">
                      <BookOpen className="w-4 h-4" />
                      Chiron Wetgeving
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/chiron-koppeling" className="flex items-center gap-2 cursor-pointer">
                      <Shield className="w-4 h-4" />
                      Chiron API Koppeling
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              
              {navLinks.map((link) => (
                link.href ? (
                  <Link
                    key={link.label}
                    to={link.href}
                    className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                ) : (
                  <button
                    key={link.label}
                    onClick={() => onScrollToSection(link.sectionId!)}
                    className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </button>
                )
              ))}
            </div>

            {/* Right side - Language + Login dropdown (desktop) / Hamburger (mobile) */}
            <div className="flex items-center gap-2">
              {isMobile ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsMobileMenuOpen(true)}
                  aria-label="Open menu"
                  className="h-10 w-10"
                >
                  <Menu className="w-5 h-5" />
                </Button>
              ) : (
                <>
                  <LanguageSwitcher variant="ghost" />
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="gap-1.5">
                        <LogIn className="w-4 h-4" />
                        <span className="hidden sm:inline">{t('navbar.login')}</span>
                        <ChevronDown className="w-3 h-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48 bg-popover border border-border shadow-lg">
                      <DropdownMenuItem asChild>
                        <Link to="/manager" className="flex items-center gap-2 cursor-pointer">
                          <LayoutDashboard className="w-4 h-4" />
                          {t('navbar.managerLogin')}
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/driver" className="flex items-center gap-2 cursor-pointer">
                          <Car className="w-4 h-4" />
                          {t('navbar.driverLogin')}
                        </Link>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Menu */}
      <MobileNavMenu 
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onScrollToSection={onScrollToSection}
      />
    </>
  );
};

export default Navbar;
