/**
 * Shared price input.
 *
 * Verzorgt:
 *  - Auto-correctie naar "12.50" bij blur (komma → punt, padding decimalen).
 *  - Inline foutmelding bij ongeldige invoer (bv. "12,5,5", "abc").
 *  - Tijdens typen: alleen cijfers + komma + punt geaccepteerd.
 *  - Geeft via `onValidChange` een schone `number | null` door aan de parent
 *    zodat submit-handlers niet meer zelf hoeven te parsen.
 *
 * `type="text"` (niet "number") omdat browsers anders komma's blokkeren
 * en geplakte waarden als "€ 12,50" niet accepteren.
 */
import { forwardRef, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  parsePriceInput,
  sanitizePriceWhileTyping,
  type PriceParseReason,
} from "@/lib/priceInput";

interface PriceInputProps {
  id?: string;
  value: string;
  onChange: (raw: string) => void;
  /** Roept met een geldige number (of null = leeg). NIET aangeroepen bij parse-fout. */
  onValidChange?: (value: number | null) => void;
  /** Verplicht veld? Lege waarde geeft dan een fout bij blur/submit. */
  required?: boolean;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
}

function reasonToKey(reason: PriceParseReason): string {
  switch (reason) {
    case "empty":
      return "common.price.required";
    case "negative":
      return "common.price.negative";
    case "tooLarge":
      return "common.price.tooLarge";
    case "invalid":
    default:
      return "common.price.invalidFormat";
  }
}

export const PriceInput = forwardRef<HTMLInputElement, PriceInputProps>(
  function PriceInput(
    {
      id,
      value,
      onChange,
      onValidChange,
      required = false,
      placeholder = "0.00",
      className,
      autoFocus,
      disabled,
      ...rest
    },
    ref,
  ) {
    const { t } = useTranslation();
    const [error, setError] = useState<string | null>(null);

    // Reset error wanneer parent de waarde extern wijzigt (bv. pre-fill).
    useEffect(() => {
      if (!value) setError(null);
    }, [value]);

    const handleChange = (raw: string) => {
      const cleaned = sanitizePriceWhileTyping(raw);
      onChange(cleaned);
      // Geen foutmelding tijdens typen — pas bij blur/submit.
      if (error) setError(null);
    };

    const handleBlur = () => {
      if (!value.trim()) {
        if (required) {
          setError(t("common.price.required"));
        } else {
          setError(null);
          onValidChange?.(null);
        }
        return;
      }
      const result = parsePriceInput(value);
      if (result.ok) {
        setError(null);
        if (result.formatted !== value) onChange(result.formatted);
        onValidChange?.(result.value);
      } else {
        const r: PriceParseReason = result.reason;
        setError(t(reasonToKey(r)));
      }
    };

    const describedBy = error ? `${id ?? "price"}-error` : undefined;

    return (
      <>
        <Input
          ref={ref}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={handleBlur}
          placeholder={placeholder}
          autoFocus={autoFocus}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(error && "border-destructive focus-visible:ring-destructive", className)}
          {...rest}
        />
        {error && (
          <p id={describedBy} className="text-xs text-destructive" role="alert">
            {error}
          </p>
        )}
      </>
    );
  },
);
