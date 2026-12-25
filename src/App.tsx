import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AppThemeProvider } from "./components/AppThemeProvider";
import { AuthProvider } from "./contexts/AuthContext";
import { SessionTimeoutProvider } from "./components/SessionTimeoutProvider";
import { SubdomainRouter } from "./components/SubdomainRouter";
import CookieConsentBanner from "./components/CookieConsentBanner";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AdsPageViewTracker } from "./components/AdsPageViewTracker";
import WhatsAppButton from "./components/WhatsAppButton";

const queryClient = new QueryClient();

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppThemeProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <AdsPageViewTracker />
            <AuthProvider>
              <SessionTimeoutProvider timeoutMinutes={30} warningMinutes={5}>
                <SubdomainRouter />
                <CookieConsentBanner />
                <WhatsAppButton />
              </SessionTimeoutProvider>
            </AuthProvider>
          </TooltipProvider>
        </AppThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
