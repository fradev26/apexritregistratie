/**
 * Manager UI om de prijsconfiguratie van het bedrijf te beheren.
 *
 * - 4 numerieke inputs (start-tarief, €/km, €/min, minimumprijs).
 * - Validatie via zod: ≥ 0, ≤ 9999, max 2 decimalen, komma & punt aanvaard.
 * - Live preview van een voorbeeldrit (10 km / 15 min).
 * - Expliciete "Opslaan" knop (geen autosave).
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calculator, Euro, Save } from "lucide-react";
import { toast } from "sonner";
import { useCompanyPricing } from "@/hooks/useCompanyPricing";
import { calculateRidePrice, formatEuro, parseEuroInput } from "@/lib/pricing";

const fieldSchema = z
  .number({ invalid_type_error: "invalid" })
  .min(0, "negative")
  .max(9999, "too_large");

const formSchema = z.object({
  startFeeEur: fieldSchema,
  pricePerKm: fieldSchema,
  pricePerMin: fieldSchema,
  minPriceEur: fieldSchema,
});

type FormErrors = Partial<Record<keyof z.infer<typeof formSchema>, string>>;

interface Props {
  companyId: string;
}

export function PricingConfigCard({ companyId }: Props) {
  const { t } = useTranslation();
  const { config, isLoading, isFallback, save } = useCompanyPricing(companyId);

  const [startFee, setStartFee] = useState<string>("");
  const [perKm, setPerKm] = useState<string>("");
  const [perMin, setPerMin] = useState<string>("");
  const [minPrice, setMinPrice] = useState<string>("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  // Sync DB-waardes naar inputs zodra geladen / gewijzigd
  useEffect(() => {
    if (isLoading) return;
    setStartFee(config.startFeeEur.toFixed(2));
    setPerKm(config.pricePerKm.toFixed(2));
    setPerMin(config.pricePerMin.toFixed(2));
    setMinPrice(config.minPriceEur.toFixed(2));
  }, [isLoading, config]);

  const parsed = useMemo(() => {
    const errs: FormErrors = {};
    const fields: Array<{ key: keyof z.infer<typeof formSchema>; raw: string }> = [
      { key: "startFeeEur", raw: startFee },
      { key: "pricePerKm", raw: perKm },
      { key: "pricePerMin", raw: perMin },
      { key: "minPriceEur", raw: minPrice },
    ];
    const values: Partial<Record<keyof z.infer<typeof formSchema>, number>> = {};
    for (const f of fields) {
      const num = parseEuroInput(f.raw);
      if (num === null) {
        errs[f.key] = "required";
        continue;
      }
      if (Number.isNaN(num)) {
        errs[f.key] = "invalid";
        continue;
      }
      const result = fieldSchema.safeParse(num);
      if (!result.success) {
        errs[f.key] = result.error.issues[0]?.message ?? "invalid";
      } else {
        values[f.key] = num;
      }
    }
    return { errs, values };
  }, [startFee, perKm, perMin, minPrice]);

  const previewPrice = useMemo(() => {
    const v = parsed.values;
    return calculateRidePrice(
      {
        startFeeEur: v.startFeeEur ?? 0,
        pricePerKm: v.pricePerKm ?? 0,
        pricePerMin: v.pricePerMin ?? 0,
        minPriceEur: v.minPriceEur ?? 0,
      },
      10,
      15,
    );
  }, [parsed]);

  const isValid = Object.keys(parsed.errs).length === 0;

  const handleSave = async () => {
    setErrors(parsed.errs);
    if (!isValid) {
      toast.error(t("manager.ridePricing.validationError"));
      return;
    }
    setSubmitting(true);
    const v = parsed.values;
    const res = await save({
      startFeeEur: v.startFeeEur ?? 0,
      pricePerKm: v.pricePerKm ?? 0,
      pricePerMin: v.pricePerMin ?? 0,
      minPriceEur: v.minPriceEur ?? 0,
    });
    setSubmitting(false);
    if (res.ok) {
      toast.success(t("manager.ridePricing.saved"));
    } else {
      toast.error(res.error ?? t("common.somethingWentWrong"));
    }
  };

  const errorLabel = (code?: string): string | null => {
    if (!code) return null;
    switch (code) {
      case "required":
        return t("manager.ridePricing.errRequired");
      case "negative":
        return t("manager.ridePricing.errNegative");
      case "too_large":
        return t("manager.ridePricing.errTooLarge");
      case "invalid":
      default:
        return t("manager.ridePricing.errInvalid");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5" />
          {t("manager.ridePricing.title")}
        </CardTitle>
        <CardDescription>
          {t("manager.ridePricing.description")}
          {isFallback && (
            <span className="block mt-1 text-warning">
              {t("manager.ridePricing.fallbackNotice")}
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <PriceField
            id="start-fee"
            label={t("manager.ridePricing.startFee")}
            value={startFee}
            onChange={setStartFee}
            error={errorLabel(errors.startFeeEur ?? parsed.errs.startFeeEur)}
            disabled={isLoading || submitting}
          />
          <PriceField
            id="per-km"
            label={t("manager.ridePricing.perKm")}
            value={perKm}
            onChange={setPerKm}
            error={errorLabel(errors.pricePerKm ?? parsed.errs.pricePerKm)}
            disabled={isLoading || submitting}
          />
          <PriceField
            id="per-min"
            label={t("manager.ridePricing.perMin")}
            value={perMin}
            onChange={setPerMin}
            error={errorLabel(errors.pricePerMin ?? parsed.errs.pricePerMin)}
            disabled={isLoading || submitting}
          />
          <PriceField
            id="min-price"
            label={t("manager.ridePricing.minPrice")}
            value={minPrice}
            onChange={setMinPrice}
            error={errorLabel(errors.minPriceEur ?? parsed.errs.minPriceEur)}
            disabled={isLoading || submitting}
          />
        </div>

        <div className="rounded-lg bg-muted/50 px-4 py-3 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {t("manager.ridePricing.previewLabel")}
          </span>
          <span className="font-semibold text-lg">€ {formatEuro(previewPrice)}</span>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isLoading || submitting || !isValid} className="gap-2">
            <Save className="h-4 w-4" />
            {submitting ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface PriceFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error: string | null;
  disabled: boolean;
}

function PriceField({ id, label, value, onChange, error, disabled }: PriceFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="flex items-center gap-1.5">
        <Euro className="h-3.5 w-3.5" />
        {label}
      </Label>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={!!error}
        className={error ? "border-destructive" : ""}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
