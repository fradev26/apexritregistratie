/**
 * PublicBookingPage — standalone publieke route /book/:slug.
 *
 * - Geen Auth/Session UI, geen login redirects.
 * - Laadt tenant-config via public-booking edge function (GET).
 * - Werkt embedded in iframe (geen X-Frame-Options gezet door edge fn).
 * - Branding (preset + logo) wordt scoped op de page-wrapper toegepast
 *   zodat tenant A nooit de styling van tenant B kan beïnvloeden.
 */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { PublicBookingForm, type BookingConfig } from "@/components/booking/PublicBookingForm";
import {
  resolveBrandingTokens,
  tokensToCssVars,
  type BrandingPreset,
  type BrandingTokens,
} from "@/lib/brandingPresets";

const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID as string;
const ENDPOINT = `https://${PROJECT_ID}.supabase.co/functions/v1/public-booking`;
const FALLBACK_LOGO = "/placeholder.svg";

type LoadState =
  | { kind: "loading" }
  | { kind: "ok"; config: BookingConfig }
  | { kind: "not_found" }
  | { kind: "disabled"; companyName?: string }
  | { kind: "error"; message: string };

export default function PublicBookingPage() {
  const { t } = useTranslation();
  const { slug = "" } = useParams<{ slug: string }>();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [logoBroken, setLogoBroken] = useState(false);

  useEffect(() => {
    // Prevent indexing of embeddable booking pages
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setState({ kind: "loading" });
      setLogoBroken(false);
      try {
        const res = await fetch(`${ENDPOINT}?slug=${encodeURIComponent(slug)}`);
        if (cancelled) return;
        if (res.status === 404) {
          setState({ kind: "not_found" });
          return;
        }
        if (res.status === 403) {
          setState({ kind: "disabled" });
          return;
        }
        if (!res.ok) {
          setState({ kind: "error", message: t("publicBooking.loadError") });
          return;
        }
        const config = (await res.json()) as BookingConfig;
        setState({ kind: "ok", config });
      } catch {
        if (!cancelled) setState({ kind: "error", message: t("publicBooking.networkError") });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, t]);

  const branding = state.kind === "ok" ? state.config.branding : null;
  const logoUrl = branding?.logo_url ?? null;

  const accentStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!branding) return undefined;
    const preset = (branding.preset as BrandingPreset) ?? "default";
    const tokens: BrandingTokens = resolveBrandingTokens(
      preset,
      branding.custom_colors as Partial<BrandingTokens> | null,
    );
    return tokensToCssVars(tokens);
  }, [branding]);

  // Mirror branding tokens to <html> so portaled popovers (Mapbox autocomplete
  // dropdown, dialogs) inherit the correct theme — they render outside the
  // <main> wrapper. Also strips any host `dark` class so a tenant's light
  // brand isn't darkened by the user's OS preference.
  useEffect(() => {
    if (!accentStyle) return;
    const root = document.documentElement;
    const prevDark = root.classList.contains("dark");
    const prevValues: Record<string, string> = {};
    const entries = Object.entries(accentStyle) as [string, string][];
    for (const [k, v] of entries) {
      if (k === "colorScheme") {
        prevValues[k] = root.style.colorScheme;
        root.style.colorScheme = String(v);
      } else if (k.startsWith("--")) {
        prevValues[k] = root.style.getPropertyValue(k);
        root.style.setProperty(k, String(v));
      }
    }
    root.classList.remove("dark");
    return () => {
      for (const [k, v] of Object.entries(prevValues)) {
        if (k === "colorScheme") root.style.colorScheme = v;
        else root.style.setProperty(k, v);
      }
      if (prevDark) root.classList.add("dark");
    };
  }, [accentStyle]);

  return (
    <main
      className="min-h-screen w-full bg-background text-foreground flex items-start justify-center p-4 sm:p-8"
      style={accentStyle}
    >
      <div className="w-full max-w-md">
        {state.kind === "loading" && (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}

        {state.kind === "not_found" && (
          <div className="rounded-lg border border-border p-6 text-center space-y-2">
            <h1 className="text-lg font-semibold">{t("publicBooking.notFoundTitle")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("publicBooking.notFoundDesc")}
            </p>
          </div>
        )}

        {state.kind === "disabled" && (
          <div className="rounded-lg border border-border p-6 text-center space-y-2">
            <h1 className="text-lg font-semibold">{t("publicBooking.disabledTitle")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("publicBooking.disabledDesc")}
            </p>
          </div>
        )}

        {state.kind === "error" && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-6 text-center">
            <p className="text-sm">{state.message}</p>
          </div>
        )}

        {state.kind === "ok" && (
          <div className="space-y-6">
            <header className="text-center space-y-2">
              <img
                src={logoUrl && !logoBroken ? logoUrl : FALLBACK_LOGO}
                alt={state.config.company_name}
                className="mx-auto h-12 w-auto object-contain"
                loading="lazy"
                decoding="async"
                onError={() => setLogoBroken(true)}
              />
              <h1 className="text-xl font-semibold">{state.config.company_name}</h1>
              <p className="text-sm text-muted-foreground">{t("publicBooking.title")}</p>
            </header>
            <PublicBookingForm slug={slug} config={state.config} endpoint={ENDPOINT} />
          </div>
        )}
      </div>
    </main>
  );
}
