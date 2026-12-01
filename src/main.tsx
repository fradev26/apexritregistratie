import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import { initializeAds } from "@/lib/analytics/gtag";
import { installContactClickTracking } from "@/lib/analytics/conversions";
initializeAds();
installContactClickTracking();

// Initialize i18n
import "./i18n";

// Initialize global error logging
import { initGlobalErrorLogging } from "@/lib/errorLogger";
initGlobalErrorLogging();

import { initNativeShell } from "@/lib/native";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing application root");
createRoot(rootElement).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

// Native only (no-op on web): status bar style + hide splash after first render
void initNativeShell();
