import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Cookie, X } from "lucide-react";

export const COOKIE_CONSENT_KEY = "apex_cookie_consent";
export const COOKIE_CONSENT_SHOW_EVENT = "apex_show_cookie_consent";

const CookieConsentBanner = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if user has already given consent
    const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!consent) {
      // Small delay to prevent flash on page load
      const timer = setTimeout(() => setIsVisible(true), 500);
      return () => clearTimeout(timer);
    }

    // Listen for event to show banner again
    const handleShowBanner = () => {
      setIsVisible(true);
    };

    window.addEventListener(COOKIE_CONSENT_SHOW_EVENT, handleShowBanner);
    return () => {
      window.removeEventListener(COOKIE_CONSENT_SHOW_EVENT, handleShowBanner);
    };
  }, []);

  const acceptAll = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify({
      essential: true,
      functional: true,
      timestamp: new Date().toISOString()
    }));
    setIsVisible(false);
  };

  const acceptEssential = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify({
      essential: true,
      functional: false,
      timestamp: new Date().toISOString()
    }));
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 md:p-6">
      <div className="max-w-4xl mx-auto bg-card border border-border rounded-lg shadow-xl">
        <div className="p-4 md:p-6">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex shrink-0 w-10 h-10 rounded-full bg-primary/10 items-center justify-center">
              <Cookie className="w-5 h-5 text-primary" />
            </div>
            
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold text-foreground mb-2">
                🍪 Wij gebruiken cookies
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                Wij gebruiken cookies om onze website te laten functioneren en uw ervaring te verbeteren. 
                Strikt noodzakelijke cookies zijn vereist voor de basisfunctionaliteit. 
                Functionele cookies helpen ons uw voorkeuren te onthouden.{" "}
                <Link 
                  to="/cookiebeleid" 
                  className="text-primary hover:underline"
                >
                  Lees meer in ons Cookiebeleid
                </Link>
              </p>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <Button onClick={acceptAll} className="w-full sm:w-auto">
                  Alle cookies accepteren
                </Button>
                <Button 
                  variant="outline" 
                  onClick={acceptEssential}
                  className="w-full sm:w-auto"
                >
                  Alleen noodzakelijke cookies
                </Button>
              </div>
            </div>

            <button
              onClick={acceptEssential}
              className="shrink-0 p-1 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Sluiten"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Helper function to show the cookie consent banner
export const showCookieConsentBanner = () => {
  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_SHOW_EVENT));
};

export default CookieConsentBanner;
