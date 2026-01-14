import { Button } from "@/components/ui/button";
import { Car, LayoutDashboard } from "lucide-react";

const Footer = () => {
  return (
    <footer className="px-6 py-12 border-t border-border/50">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Logo and tagline */}
          <div className="text-center md:text-left">
            <h4 className="text-2xl font-bold text-primary">APEX</h4>
            <p className="text-muted-foreground text-sm mt-1">
              Taxi Management Platform
            </p>
          </div>

          {/* Quick links */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button 
              variant="ghost" 
              className="gap-2"
              onClick={() => window.location.href = '/manager'}
            >
              <LayoutDashboard className="w-4 h-4" />
              Manager Dashboard
            </Button>
            <Button 
              variant="ghost" 
              className="gap-2"
              onClick={() => window.location.href = '/driver'}
            >
              <Car className="w-4 h-4" />
              Driver App
            </Button>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-8 pt-8 border-t border-border/30 text-center">
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} APEX Taxi Management. Alle rechten voorbehouden.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
