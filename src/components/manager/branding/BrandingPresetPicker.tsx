/**
 * BrandingPresetPicker — visuele preset-selector met swatches.
 */
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BRANDING_PRESETS,
  BRANDING_PRESET_LABELS,
  type BrandingPreset,
} from "@/lib/brandingPresets";

interface Props {
  value: BrandingPreset;
  onChange: (v: BrandingPreset) => void;
}

const ORDER: Exclude<BrandingPreset, "custom">[] = ["default", "blue", "mono", "dark"];

export function BrandingPresetPicker({ value, onChange }: Props) {
  return (
    <div
      role="radiogroup"
      aria-label="Kleurenthema"
      className="grid grid-cols-2 sm:grid-cols-4 gap-3"
    >
      {ORDER.map((preset) => {
        const tokens = BRANDING_PRESETS[preset];
        const selected = value === preset;
        return (
          <button
            key={preset}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(preset)}
            className={cn(
              "relative flex flex-col items-stretch rounded-md border p-2 text-left transition",
              "hover:border-foreground/30 focus:outline-none focus:ring-2 focus:ring-ring",
              selected ? "border-primary ring-2 ring-primary/40" : "border-border",
            )}
          >
            <div
              className="h-12 w-full rounded"
              style={{
                background: `linear-gradient(135deg, hsl(${tokens.primary}) 0%, hsl(${tokens.accent}) 60%, hsl(${tokens.background}) 100%)`,
              }}
              aria-hidden
            />
            <span className="mt-2 text-xs font-medium">
              {BRANDING_PRESET_LABELS[preset]}
            </span>
            {selected && (
              <span className="absolute top-1.5 right-1.5 rounded-full bg-primary text-primary-foreground p-0.5">
                <Check className="h-3 w-3" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
