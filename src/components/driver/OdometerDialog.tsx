import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  mode: "start" | "end";
  /** Beginstand van de open dienst (bij einde), als hint en ondergrens. */
  startKm?: number | null;
  /** Foutmelding van de server (bv. stand lager dan de vorige). */
  error?: string | null;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: (km: number) => void;
}

/** Kilometerstand bij begin/einde van de dienst — hele kilometers zoals op de teller. */
export function OdometerDialog({ open, mode, startKm, error, submitting, onCancel, onConfirm }: Props) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");

  useEffect(() => {
    if (open) setValue("");
  }, [open]);

  const km = /^\d{1,7}$/.test(value.trim()) ? Number(value.trim()) : null;
  const belowStart = mode === "end" && km != null && startKm != null && km < startKm;
  const valid = km != null && !belowStart;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !submitting && onCancel()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{mode === "start" ? t("driver.shift.startTitle") : t("driver.shift.endTitle")}</DialogTitle>
          <DialogDescription>{t("driver.shift.description")}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && km != null) onConfirm(km);
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="odometer">{t("driver.shift.odometerLabel")}</Label>
            <Input
              id="odometer"
              inputMode="numeric"
              pattern="[0-9]*"
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))}
              placeholder={mode === "end" && startKm != null ? String(startKm) : "123456"}
              aria-invalid={belowStart || !!error}
            />
            {mode === "end" && startKm != null && (
              <p className="text-xs text-muted-foreground">{t("driver.shift.startHint", { km: startKm })}</p>
            )}
            {belowStart && <p role="alert" className="text-sm text-destructive">{t("driver.shift.belowStart", { km: startKm })}</p>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!valid || submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "start" ? t("driver.shift.confirmStart") : t("driver.shift.confirmEnd")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
