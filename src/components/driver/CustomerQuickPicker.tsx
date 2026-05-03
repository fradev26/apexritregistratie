/**
 * Compacte klantkoppeling voor de Quick Book Ride flow van de chauffeur.
 *
 * Gedrag:
 *  - Optioneel: rit kan zonder klant geboekt worden.
 *  - Bestaande klant zoeken (autocomplete op naam/telefoon/email/bedrijf).
 *  - Nieuwe klant inline aanmaken (naam verplicht, telefoon optioneel).
 *  - Duplicate detectie op naam + laatste 6 telefoon-cijfers (zelfde tenant).
 *  - Multi-tenant: useCustomers() laadt enkel klanten van de eigen company
 *    (via RLS + company_id filter); cross-tenant lookup is onmogelijk.
 *
 * UX: toont geselecteerde klant als verwijderbare badge — geen grote form.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Search, UserPlus, X, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useCustomers, type Customer } from "@/hooks/useCustomers";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { toast } from "sonner";

interface Props {
  companyId: string;
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
  disabled?: boolean;
}

type Mode = "idle" | "search" | "create";

export function CustomerQuickPicker({ companyId, value, onChange, disabled }: Props) {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const { customers, search, setSearch, create, findDuplicate, loading } =
    useCustomers(companyId);

  const [mode, setMode] = useState<Mode>("idle");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const duplicate = useMemo(
    () => (mode === "create" ? findDuplicate(name, phone) : null),
    [mode, name, phone, findDuplicate],
  );

  const reset = () => {
    setMode("idle");
    setName("");
    setPhone("");
    setSearch("");
  };

  const select = (c: Customer) => {
    onChange(c);
    reset();
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error(t("driver.newRide.customerNameRequired"));
      return;
    }
    if (!isOnline) {
      toast.error(t("driver.newRide.customerOfflineError"));
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const phoneTrimmed = phone.trim();
      const { data, error } = await create({
        name: trimmed,
        phone: phoneTrimmed || undefined,
      });
      if (error || !data) {
        toast.error(t("driver.newRide.customerCreateFailed"));
        return;
      }
      toast.success(t("driver.newRide.customerCreated"));
      select(data);
    } finally {
      setSubmitting(false);
    }
  };

  // Selected state
  if (value) {
    return (
      <div className="space-y-2">
        <Label>{t("driver.newRide.customerOptional")}</Label>
        <div className="flex items-center gap-2 rounded-md border border-input bg-muted/40 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{value.name}</p>
            {value.phone && (
              <p className="text-xs text-muted-foreground truncate">{value.phone}</p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => onChange(null)}
            disabled={disabled}
            aria-label={t("driver.newRide.customerRemove")}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label>{t("driver.newRide.customerOptional")}</Label>

      {mode === "idle" && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMode("search")}
            disabled={disabled}
            className="justify-center gap-1.5"
          >
            <Search className="h-4 w-4" />
            {t("driver.newRide.customerSearch")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMode("create")}
            disabled={disabled}
            className="justify-center gap-1.5"
          >
            <UserPlus className="h-4 w-4" />
            {t("driver.newRide.customerNew")}
          </Button>
        </div>
      )}

      {mode === "search" && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("driver.newRide.customerSearchPlaceholder")}
              className="pl-9"
            />
          </div>
          <div className="max-h-44 overflow-y-auto rounded-md border border-input">
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : customers.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted-foreground">
                {t("driver.newRide.noCustomers")}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {customers.slice(0, 25).map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => select(c)}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-muted/60 focus:bg-muted/60 focus:outline-none"
                    >
                      <span className="block font-medium truncate">{c.name}</span>
                      {(c.phone || c.email) && (
                        <span className="block text-xs text-muted-foreground truncate">
                          {[c.phone, c.email].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reset}
            className="w-full"
          >
            {t("common.cancel")}
          </Button>
        </div>
      )}

      {mode === "create" && (
        <div className="space-y-2 rounded-md border border-input p-3">
          <div className="space-y-1.5">
            <Label htmlFor="cust-name" className="text-xs">
              {t("driver.newRide.customerName")} *
            </Label>
            <Input
              id="cust-name"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              placeholder={t("driver.newRide.customerName")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-phone" className="text-xs">
              {t("driver.newRide.customerPhone")}
            </Label>
            <Input
              id="cust-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={40}
              placeholder="+32 ..."
            />
          </div>

          {duplicate && (
            <button
              type="button"
              onClick={() => select(duplicate)}
              className="flex w-full items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-2.5 py-2 text-left"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-warning mt-0.5" />
              <div className="min-w-0 text-xs">
                <p className="font-medium text-foreground">
                  {t("driver.newRide.customerDuplicateFound")}
                </p>
                <p className="text-muted-foreground truncate">
                  {duplicate.name}
                  {duplicate.phone ? ` · ${duplicate.phone}` : ""}
                </p>
                <Badge variant="outline" className="mt-1">
                  {t("driver.newRide.customerUseExisting")}
                </Badge>
              </div>
            </button>
          )}

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={reset}
              disabled={submitting}
              className="flex-1"
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleCreate}
              disabled={submitting || !name.trim() || !!duplicate}
              className="flex-1"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                t("driver.newRide.customerSave")
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
