import { useState, useEffect, forwardRef } from "react";
import { isNative } from "@/lib/native";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Cookie, X } from "lucide-react";

export const COOKIE_CONSENT_KEY = "apex_cookie_consent";
export const COOKIE_CONSENT_SHOW_EVENT = "apex_show_cookie_consent";

const CookieConsentBanner = forwardRef<HTMLDivElement, Record<string, never>>((_, ref) => {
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

  if (!isVisible || isNative()) return null;

  return (
    <div ref={ref} className="fixed bottom-0 left-0 right-0 z-50 p-2 md:p-6">
      <div className="max-w-4xl mx-auto bg-card border border-border rounded-lg shadow-xl">
        <div className="p-3 md:p-6">
          <div className="flex items-start gap-2 md:gap-4">
            <div className="hidden md:flex shrink-0 w-10 h-10 rounded-full bg-primary/10 items-center justify-center">
              <Cookie className="w-5 h-5 text-primary" />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1 md:mb-2">
                <h3 className="text-sm md:text-lg font-semibold text-foreground">
                  🍪 Cookies
                </h3>
                <button
                  onClick={acceptEssential}
                  className="md:hidden shrink-0 p-1 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Sluiten"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs md:text-sm text-muted-foreground mb-2 md:mb-4 line-clamp-2 md:line-clamp-none">
                Wij gebruiken cookies voor functionaliteit.{" "}
                <Link 
                  to="/cookiebeleid" 
                  className="text-primary hover:underline"
                >
                  Meer info
                </Link>
              </p>
              
              <div className="flex flex-row gap-2 md:gap-3">
                <Button 
                  onClick={acceptAll} 
                  size="sm"
                  className="flex-1 md:flex-none text-xs md:text-sm"
                >
                  Accepteren
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={acceptEssential}
                  className="flex-1 md:flex-none text-xs md:text-sm"
                >
                  Alleen noodzakelijk
                </Button>
              </div>
            </div>

            <button
              onClick={acceptEssential}
              className="hidden md:block shrink-0 p-1 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Sluiten"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

CookieConsentBanner.displayName = 'CookieConsentBanner';

// Helper function to show the cookie consent banner
export const showCookieConsentBanner = () => {
  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_SHOW_EVENT));
};

export default CookieConsentBanner;
