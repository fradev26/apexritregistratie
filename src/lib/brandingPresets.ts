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
  background: string;
  foreground: string;
  ring: string;
}

type PresetMap = Record<Exclude<BrandingPreset, "custom">, BrandingTokens>;

export const BRANDING_PRESETS: PresetMap = {
  default: {
    primary: "142 71% 35%",
    primaryForeground: "0 0% 100%",
    secondary: "142 30% 92%",
    secondaryForeground: "142 71% 20%",
    accent: "142 71% 45%",
    background: "0 0% 100%",
    foreground: "222 47% 11%",
    ring: "142 71% 35%",
  },
  blue: {
    primary: "221 83% 53%",
    primaryForeground: "0 0% 100%",
    secondary: "221 30% 94%",
    secondaryForeground: "221 70% 20%",
    accent: "221 83% 60%",
    background: "0 0% 100%",
    foreground: "222 47% 11%",
    ring: "221 83% 53%",
  },
  mono: {
    primary: "0 0% 9%",
    primaryForeground: "0 0% 100%",
    secondary: "0 0% 96%",
    secondaryForeground: "0 0% 9%",
    accent: "0 0% 20%",
    background: "0 0% 100%",
    foreground: "0 0% 9%",
    ring: "0 0% 9%",
  },
  dark: {
    primary: "210 40% 98%",
    primaryForeground: "222 47% 11%",
    secondary: "217 33% 17%",
    secondaryForeground: "210 40% 98%",
    accent: "217 33% 25%",
    background: "222 47% 11%",
    foreground: "210 40% 98%",
    ring: "210 40% 80%",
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
 * Convert tokens to a React CSSProperties object that overrides the
 * design-system tokens within a scoped element.
 */
export function tokensToCssVars(tokens: BrandingTokens): React.CSSProperties {
  return {
    ["--primary" as string]: tokens.primary,
    ["--primary-foreground" as string]: tokens.primaryForeground,
    ["--secondary" as string]: tokens.secondary,
    ["--secondary-foreground" as string]: tokens.secondaryForeground,
    ["--accent" as string]: tokens.accent,
    ["--background" as string]: tokens.background,
    ["--foreground" as string]: tokens.foreground,
    ["--ring" as string]: tokens.ring,
  } as React.CSSProperties;
}
