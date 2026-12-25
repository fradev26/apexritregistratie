/**
 * brandingPresets — centrale definitie van tenant kleurpresets.
 * Alle waarden zijn HSL-triplets ("H S% L%") zodat ze direct als CSS-var
 * waarden in design-system tokens (--primary, --background, ...) kunnen
 * worden gezet.
 */
export type BrandingPreset = "default" | "blue" | "mono" | "dark" | "custom";

export interface BrandingTokens {
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  accent: string;
  accentForeground: string;
  background: string;
  foreground: string;
  ring: string;
  popover: string;
  popoverForeground: string;
  card: string;
  cardForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  input: string;
}

// Sensible neutrals for light vs dark surfaces — used to fill in
// popover/card/border/muted tokens per preset so the entire shadcn UI
// (including Mapbox autocomplete dropdown) stays theme-aware.
const LIGHT_NEUTRALS = {
  popover: "0 0% 100%",
  popoverForeground: "222 47% 11%",
  card: "0 0% 100%",
  cardForeground: "222 47% 11%",
  muted: "210 20% 96%",
  mutedForeground: "215 16% 40%",
  border: "214 32% 88%",
  input: "214 32% 88%",
} as const;

const DARK_NEUTRALS = {
  popover: "222 47% 14%",
  popoverForeground: "210 40% 98%",
  card: "222 47% 14%",
  cardForeground: "210 40% 98%",
  muted: "217 33% 22%",
  mutedForeground: "215 20% 72%",
  border: "217 33% 24%",
  input: "217 33% 24%",
} as const;

type PresetMap = Record<Exclude<BrandingPreset, "custom">, BrandingTokens>;

export const BRANDING_PRESETS: PresetMap = {
  default: {
    primary: "142 71% 35%",
    primaryForeground: "0 0% 100%",
    secondary: "142 30% 92%",
    secondaryForeground: "142 71% 20%",
    accent: "142 71% 45%",
    accentForeground: "0 0% 100%",
    background: "0 0% 100%",
    foreground: "222 47% 11%",
    ring: "142 71% 35%",
    ...LIGHT_NEUTRALS,
  },
  blue: {
    primary: "221 83% 53%",
    primaryForeground: "0 0% 100%",
    secondary: "221 30% 94%",
    secondaryForeground: "221 70% 20%",
    accent: "221 83% 60%",
    accentForeground: "0 0% 100%",
    background: "0 0% 100%",
    foreground: "222 47% 11%",
    ring: "221 83% 53%",
    ...LIGHT_NEUTRALS,
  },
  mono: {
    primary: "0 0% 9%",
    primaryForeground: "0 0% 100%",
    secondary: "0 0% 96%",
    secondaryForeground: "0 0% 9%",
    accent: "0 0% 20%",
    accentForeground: "0 0% 100%",
    background: "0 0% 100%",
    foreground: "0 0% 9%",
    ring: "0 0% 9%",
    ...LIGHT_NEUTRALS,
  },
  dark: {
    primary: "210 40% 98%",
    primaryForeground: "222 47% 11%",
    secondary: "217 33% 17%",
    secondaryForeground: "210 40% 98%",
    accent: "217 33% 25%",
    accentForeground: "210 40% 98%",
    background: "222 47% 11%",
    foreground: "210 40% 98%",
    ring: "210 40% 80%",
    ...DARK_NEUTRALS,
  },
};

export const BRANDING_PRESET_LABELS: Record<BrandingPreset, string> = {
  default: "Standaard (groen)",
  blue: "Blauw",
  mono: "Zwart/wit",
  dark: "Donker",
  custom: "Aangepast",
};

export function resolveBrandingTokens(
  preset: BrandingPreset,
  custom?: Partial<BrandingTokens> | null,
): BrandingTokens {
  if (preset === "custom" && custom) {
    return { ...BRANDING_PRESETS.default, ...custom } as BrandingTokens;
  }
  if (preset === "custom") return BRANDING_PRESETS.default;
  return BRANDING_PRESETS[preset];
}

/**
 * Detect if a tokens set represents a dark surface (background lightness < 50%).
 */
export function isDarkBranding(tokens: BrandingTokens): boolean {
  const parts = tokens.background.trim().split(/\s+/);
  const lStr = parts[2]?.replace("%", "") ?? "100";
  const l = Number(lStr);
  return Number.isFinite(l) && l < 50;
}

/**
 * Convert tokens to a React CSSProperties object that overrides the
 * design-system tokens within a scoped element. Includes popover/card/muted/
 * border tokens so the entire shadcn UI (incl. Mapbox autocomplete dropdown)
 * is theme-aware and not affected by the host page's light/dark mode.
 */
export function tokensToCssVars(tokens: BrandingTokens): React.CSSProperties {
  return {
    ["--primary" as string]: tokens.primary,
    ["--primary-text" as string]: tokens.primary,
    ["--primary-foreground" as string]: tokens.primaryForeground,
    ["--secondary" as string]: tokens.secondary,
    ["--secondary-foreground" as string]: tokens.secondaryForeground,
    ["--accent" as string]: tokens.accent,
    ["--accent-foreground" as string]: tokens.accentForeground,
    ["--background" as string]: tokens.background,
    ["--foreground" as string]: tokens.foreground,
    ["--ring" as string]: tokens.ring,
    ["--popover" as string]: tokens.popover,
    ["--popover-foreground" as string]: tokens.popoverForeground,
    ["--card" as string]: tokens.card,
    ["--card-foreground" as string]: tokens.cardForeground,
    ["--muted" as string]: tokens.muted,
    ["--muted-foreground" as string]: tokens.mutedForeground,
    ["--border" as string]: tokens.border,
    ["--input" as string]: tokens.input,
    colorScheme: isDarkBranding(tokens) ? "dark" : "light",
  } as React.CSSProperties;
}

