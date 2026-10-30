/**
 * Modal voor afronding van een dispatch-rit.
 * Vraagt prijs + betaalmethode + (optioneel) contract-info.
 * Gebruikt door DispatchDashboard via useRideActions.complete().
 */
import { useEffect, useMemo, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PaymentMethod } from "@/lib/rideStateMachine";
import { useCompanyPricing } from "@/hooks/useCompanyPricing";
import { calculateRidePrice, formatEuro } from "@/lib/pricing";
import { parsePriceInput } from "@/lib/priceInput";
import { PriceInput } from "@/components/ui/price-input";
import { toast } from "sonner";
import { isSuspiciousQuickRide } from "@/lib/rideSanity";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface RideCompletionInput {
  priceEur: number;
  paymentMethod: PaymentMethod;
  contractnummer?: string;
  contractant?: string;
  afstandKm?: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: (data: RideCompletionInput) => Promise<boolean>;
  estimatedKm?: number;
  companyId?: string;
  startedAt?: string | null;
}

export function RideCompletionDialog({ open, onClose, onConfirm, estimatedKm, companyId, startedAt }: Props) {
  const { t } = useTranslation();
  const { config: pricing } = useCompanyPricing(companyId ?? null);
  const [priceEur, setPriceEur] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [contractnummer, setContractnummer] = useState("");
  const [contractant, setContractant] = useState("");
  const [afstandKm, setAfstandKm] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [pending, setPending] = useState<RideCompletionInput | null>(null);

  useEffect(() => {
    if (open) {
      const km = estimatedKm ?? 0;
      const min = startedAt
        ? Math.max(0, (Date.now() - new Date(startedAt).getTime()) / 60000)
        : 0;
      const suggested = calculateRidePrice(pricing, km, min);
      setPriceEur(suggested > 0 ? suggested.toFixed(2) : "");
      setPaymentMethod("cash");
      setContractnummer("");
      setContractant("");
      setAfstandKm(estimatedKm ? estimatedKm.toFixed(2) : "");
      setSubmitting(false);
    }
  }, [open, estimatedKm, startedAt, pricing]);

  const suggestedDisplay = useMemo(() => {
    const km = estimatedKm ?? 0;
    const min = startedAt
      ? Math.max(0, (Date.now() - new Date(startedAt).getTime()) / 60000)
      : 0;
    return formatEuro(calculateRidePrice(pricing, km, min));
  }, [pricing, estimatedKm, startedAt]);

  const handleSubmit = async () => {
    const parsedPrice = parsePriceInput(priceEur);
    if (!parsedPrice.ok) {
      toast.error(t("common.price.invalidFormat"));
      return;
    }
    if (parsedPrice.formatted !== priceEur) setPriceEur(parsedPrice.formatted);
    let kmNum: number | undefined;
    if (afstandKm.trim()) {
      const parsedKm = parsePriceInput(afstandKm);
      if (!parsedKm.ok) {
        toast.error(t("common.price.invalidFormat"));
        return;
      }
      kmNum = parsedKm.value;
      if (parsedKm.formatted !== afstandKm) setAfstandKm(parsedKm.formatted);
    }
    const input: RideCompletionInput = {
      priceEur: parsedPrice.value,
      paymentMethod,
      contractnummer: paymentMethod === "contract" ? contractnummer || undefined : undefined,
      contractant: paymentMethod === "contract" ? contractant || undefined : undefined,
      afstandKm: kmNum,
    };
    if (isSuspiciousQuickRide(startedAt, kmNum)) {
      setPending(input);
      return;
    }
    await submit(input);
  };

  const submit = async (input: RideCompletionInput) => {
    setSubmitting(true);
    const ok = await onConfirm(input);
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-safe-dialog overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("driver.completion.title")}</DialogTitle>
          <DialogDescription>{t("driver.completion.description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="price">{t("driver.completion.price")}</Label>
            <PriceInput
              id="price"
              value={priceEur}
              onChange={setPriceEur}
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment">{t("driver.completion.paymentMethod")}</Label>
            <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
              <SelectTrigger id="payment">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">{t("driver.payment.cash")}</SelectItem>
                <SelectItem value="card">{t("driver.payment.card")}</SelectItem>
                <SelectItem value="contract">{t("driver.payment.contract")}</SelectItem>
                <SelectItem value="app">{t("driver.payment.app")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {paymentMethod === "contract" && (
            <>
              <div className="space-y-2">
                <Label htmlFor="contractnr">{t("driver.completion.contractNumber")}</Label>
                <Input
                  id="contractnr"
                  value={contractnummer}
                  onChange={(e) => setContractnummer(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contractant">{t("driver.completion.contractParty")}</Label>
                <Input
                  id="contractant"
                  value={contractant}
                  onChange={(e) => setContractant(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="km">{t("driver.completion.distance")}</Label>
            <PriceInput
              id="km"
              value={afstandKm}
              onChange={setAfstandKm}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={submitting || !priceEur}>
            {submitting ? t("common.saving") : t("driver.actions.complete")}
          </Button>
        </DialogFooter>
      </DialogContent>
      <AlertDialog open={!!pending} onOpenChange={(v) => !v && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("driver.completion.quickRideTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("driver.completion.quickRideBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const input = pending;
                setPending(null);
                if (input) void submit(input);
              }}
            >
              {t("driver.completion.quickRideConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
