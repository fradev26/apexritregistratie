import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BookOpen, Car, CheckCircle2, ChevronDown, FileCheck, LayoutDashboard, Menu, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { REGISTRATION_PATH } from "@/config/signupLinks";
import MobileNavMenu from "./MobileNavMenu";
import apexLogo from "@/assets/apex-logo.png";

interface NavbarProps {
  /** Vervangt de startknop, bv. op de starterspagina. */
  cta?: ReactNode;
}

const chironLinks = [
  { to: "/chiron-taxi-software", label: "Chiron Taxi Software", icon: Shield },
  { to: "/chiron-ritregistratie", label: "Chiron Ritregistratie", icon: FileCheck },
  { to: "/chiron-ready-taxi", label: "Chiron Ready Checklist", icon: CheckCircle2 },
  { to: "/chiron-wetgeving", label: "Chiron Wetgeving", icon: BookOpen },
  { to: "/chiron-koppeling", label: "Chiron API Koppeling", icon: Shield },
];

const linkClass = "text-sm font-medium text-foreground/80 transition-colors hover:text-foreground";

const Navbar = ({ cta }: NavbarProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navLinks: Array<{ label: string; sectionId?: string; href?: string }> = [
    { label: t('navbar.howItWorks'), sectionId: 'how-it-works' },
    { label: t('navbar.pricing'), sectionId: 'pricing' },
    { label: t('navbar.faq'), sectionId: 'faq' },
    { label: t('navbar.knowledgeBase'), href: '/blog' },
    { label: t('navbar.contact'), href: '/contact' },
  ];

  // Staat de sectie niet op deze pagina, ga dan naar die sectie op de startpagina.
  const goToSection = (sectionId: string) => {
    const section = document.getElementById(sectionId);
    if (section) section.scrollIntoView({ behavior: 'smooth' });
    else navigate(`/#${sectionId}`);
  };

  return (
    <>
      <nav className="fixed left-0 right-0 top-0 z-40 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2">
            <img
              src={apexLogo}
              alt=""
              className="h-8 w-8"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <span className="whitespace-nowrap text-lg font-bold">APEX Tracker</span>
          </Link>

          <div className="hidden items-center gap-6 lg:flex">
            <DropdownMenu>
              <DropdownMenuTrigger className={`flex items-center gap-1 ${linkClass}`}>
                Chiron
                <ChevronDown className="h-3 w-3" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-60">
                {chironLinks.map((link) => (
                  <DropdownMenuItem key={link.to} asChild>
                    <Link to={link.to} className="flex cursor-pointer items-center gap-2">
                      <link.icon className="h-4 w-4" aria-hidden />
                      {link.label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {navLinks.map((link) =>
              link.href ? (
                <Link key={link.label} to={link.href} className={linkClass}>{link.label}</Link>
              ) : (
                <button key={link.label} type="button" onClick={() => goToSection(link.sectionId!)} className={linkClass}>
                  {link.label}
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <div className="hidden items-center gap-2 lg:flex">
              <LanguageSwitcher variant="ghost" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-1.5">
                    {t('navbar.login')}
                    <ChevronDown className="h-3 w-3" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem asChild>
                    <Link to="/manager" className="flex cursor-pointer items-center gap-2">
                      <LayoutDashboard className="h-4 w-4" aria-hidden />
                      {t('navbar.managerLogin')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/driver" className="flex cursor-pointer items-center gap-2">
                      <Car className="h-4 w-4" aria-hidden />
                      {t('navbar.driverLogin')}
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {cta ?? (
              <Button asChild>
                <Link to={REGISTRATION_PATH}>{t('hero.ctaPrimary')}</Link>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open menu"
              className="-mr-2 h-11 w-11 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </nav>

      <MobileNavMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onScrollToSection={goToSection}
      />
    </>
  );
};

export default Navbar;
