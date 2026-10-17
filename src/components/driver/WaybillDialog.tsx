/**
 * Vrachtbrief / waybill — toont de details van de huidige (of geselecteerde) rit
 * voor inspectie door politie of controleur.
 */
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { DriverRide } from "@/hooks/useDriverRides";
import type { DriverConfig } from "@/types/driver";

interface Props {
  open: boolean;
  onClose: () => void;
  ride: DriverRide | null;
  config: DriverConfig;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 py-2 border-b border-border/60 last:border-0">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="text-sm text-foreground break-words">{value || "—"}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card">
      <div className="px-4 py-2 border-b bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      <div className="px-4 py-1">{children}</div>
    </section>
  );
}

export function WaybillDialog({ open, onClose, ride, config }: Props) {
  const { t, i18n } = useTranslation();

  const fmtTime = (iso: string | null | undefined) => {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat(i18n.language, {
        dateStyle: "short",
        timeStyle: "medium",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md max-h-safe-dialog flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-2">
          <DialogTitle>{t("driver.waybill.title")}</DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 px-6 pb-6">
          <h2 className="text-2xl font-bold tracking-tight mb-4 uppercase">
            {config.bedrijfsnaam}
          </h2>

          {!ride ? (
            <p className="text-sm text-muted-foreground py-12 text-center">
              {t("driver.waybill.noActiveRide")}
            </p>
          ) : (
            <div className="space-y-4">
              <Section title={t("driver.waybill.tripInformation")}>
                <Row
                  label={t("driver.waybill.fare")}
                  value={ride.price_eur != null ? ride.price_eur.toFixed(2) : ""}
                />
              </Section>

              <Section title={t("driver.waybill.trip")}>
                <Row label={t("driver.waybill.tripNumber")} value={ride.ritnummer} />
                <Row
                  label={t("driver.waybill.time")}
                  value={fmtTime(ride.start_time ?? ride.pickup_time ?? ride.created_at)}
                />
                <Row
                  label={t("driver.waybill.passengerName")}
                  value={ride.customers?.name ?? ""}
                />
                <Row label={t("driver.waybill.from")} value={ride.pickup_address ?? ""} />
                <Row label={t("driver.waybill.to")} value={ride.dropoff_address ?? ""} />
              </Section>

              <Section title={t("driver.waybill.driver")}>
                <Row label={t("driver.waybill.name")} value={config.chauffeurNaam} />
                <Row
                  label={t("driver.waybill.licensePlate")}
                  value={config.nummerplaat}
                />
                <Row
                  label={t("driver.waybill.passengerCapacity")}
                  value="4"
                />
              </Section>
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
