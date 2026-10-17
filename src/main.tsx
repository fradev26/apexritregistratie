import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";

// Initialize i18n
import "./i18n";

// Initialize global error logging
import { initGlobalErrorLogging } from "@/lib/errorLogger";
initGlobalErrorLogging();

import { initNativeShell } from "@/lib/native";

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

// Native only (no-op on web): status bar style + hide splash after first render
void initNativeShell();
