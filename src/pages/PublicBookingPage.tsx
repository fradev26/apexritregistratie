/**
 * PublicBookingPage — standalone publieke route /book/:slug.
 *
 * - Geen Auth/Session UI, geen login redirects.
 * - Laadt tenant-config via public-booking edge function (GET).
 * - Werkt embedded in iframe (geen X-Frame-Options gezet door edge fn).
 */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { PublicBookingForm, type BookingConfig } from "@/components/booking/PublicBookingForm";

const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID as string;
const ENDPOINT = `https://${PROJECT_ID}.supabase.co/functions/v1/public-booking`;

/**
 * Converts an input color (hex #rrggbb / #rgb, or `H S% L%` triplet) to the
 * HSL triplet string used by the design system tokens (e.g. "221 83% 53%").
 * Returns null if the value cannot be parsed.
 */
function hexToHslTriplet(input: string): string | null {
  const v = input.trim();
  // Already an HSL triplet like "221 83% 53%"
  if (/^\d{1,3}\s+\d{1,3}%\s+\d{1,3}%$/.test(v)) return v;
  const hex = v.startsWith("#") ? v.slice(1) : v;
  const full =
    hex.length === 3
      ? hex.split("").map((c) => c + c).join("")
      : hex.length === 6
        ? hex
        : null;
  if (!full || !/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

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
  }, [slug]);

  const brandColor = state.kind === "ok" ? state.config.brand_color : null;
  const accentStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!brandColor) return undefined;
    const hsl = hexToHslTriplet(brandColor);
    if (!hsl) return undefined;
    // Override theme tokens within this scope so buttons/focus rings/links inherit the brand
    return {
      ["--booking-brand" as string]: brandColor,
      ["--primary" as string]: hsl,
      ["--ring" as string]: hsl,
      ["--accent" as string]: hsl,
    } as React.CSSProperties;
  }, [brandColor]);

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
              {state.config.logo_url && (
                <img
                  src={state.config.logo_url}
                  alt={state.config.company_name}
                  className="mx-auto h-10 w-auto object-contain"
                />
              )}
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
