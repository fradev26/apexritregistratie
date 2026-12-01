import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "next-themes";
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
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="apex-theme">
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <AdsPageViewTracker />
            <AuthProvider>
              <SessionTimeoutProvider timeoutMinutes={30} warningMinutes={5}>
                <SubdomainRouter />
                <CookieConsentBanner />
                <WhatsAppButton />
              </SessionTimeoutProvider>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
