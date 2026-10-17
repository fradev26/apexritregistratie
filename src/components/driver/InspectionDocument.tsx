/**
 * Inspectiedocument (vrachtbrief) — toont per rit:
 *  - Identiteit (bedrijf, voertuig, chauffeur, rit-ID)
 *  - Ritmetadata (uit rides tabel, opgeslagen data)
 *  - Chiron verzendstatus per direction (vertrek/aankomst)
 *  - Exacte verzonden payload (1-op-1 uit chiron_api_calls.request_payload, immutable)
 *
 * Geen live berekeningen. Alles audit-proof opgeslagen.
 */
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Printer, X } from "lucide-react";
import type { HistoryRide, ChironCallRow } from "@/hooks/useDriverRideHistory";
import type { DriverConfig } from "@/types/driver";
import { getChironErrorInfo } from "@/lib/chiron-error-codes";

interface Props {
  open: boolean;
  onClose: () => void;
  ride: HistoryRide | null;
  config: DriverConfig;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[160px_1fr] gap-3 py-1.5 border-b border-border/40 last:border-0 text-sm">
      <div className="text-muted-foreground">{label}</div>
      <div className="text-foreground break-words font-mono text-xs">{value ?? "—"}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card overflow-hidden">
      <div className="px-4 py-2 border-b bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      <div className="px-4 py-2">{children}</div>
    </section>
  );
}

function fmt(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function CallBlock({ call, t }: { call: ChironCallRow; t: (k: string) => string }) {
  const payload = (call.request_payload ?? {}) as Record<string, unknown>;
  const keys = Object.keys(payload);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="uppercase">
          {call.direction}
        </Badge>
        {call.success ? (
          <Badge className="bg-green-600/15 text-green-700 dark:text-green-400 border-green-600/30">
            {t("driver.inspection.sent")}
          </Badge>
        ) : (
          <Badge variant="destructive">{t("driver.inspection.failed")}</Badge>
        )}
        {call.environment && (
          <Badge variant="secondary" className="uppercase">{call.environment}</Badge>
        )}
        {call.http_status !== null && (
          <span className="text-xs text-muted-foreground">HTTP {call.http_status}</span>
        )}
        <span className="text-xs text-muted-foreground ml-auto">
          {new Date(call.created_at).toLocaleString()}
        </span>
      </div>

      {call.error_codes && call.error_codes.length > 0 && (
        <div className="rounded border border-destructive/40 bg-destructive/5 p-2 text-xs space-y-1">
          {call.error_codes.map((code) => {
            const info = getChironErrorInfo(code);
            return (
              <div key={code}>
                <span className="font-mono font-semibold">{code}</span>
                <span className="text-muted-foreground"> — {info.message}</span>
                {info.hint && <div className="text-muted-foreground italic">{info.hint}</div>}
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded border bg-muted/20 p-2">
        <div className="text-xs font-semibold mb-1 text-muted-foreground uppercase">
          {t("driver.inspection.exactPayload")}
        </div>
        {keys.length === 0 ? (
          <div className="text-xs text-muted-foreground">—</div>
        ) : (
          <div>
            {keys.map((k) => (
              <Row key={k} label={k} value={fmt(payload[k])} />
            ))}
          </div>
        )}
        <details className="mt-2">
          <summary className="text-xs text-muted-foreground cursor-pointer">
            {t("driver.inspection.rawJson")}
          </summary>
          <pre className="mt-1 text-[10px] leading-tight whitespace-pre-wrap break-all bg-background p-2 rounded border max-h-64 overflow-auto">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </details>
      </div>
    </div>
  );
}

export function InspectionDocument({ open, onClose, ride, config }: Props) {
  const { t, i18n } = useTranslation();

  const fmtTime = (iso: string | null | undefined) => {
    if (!iso) return "—";
    try {
      return new Intl.DateTimeFormat(i18n.language, { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl w-[96vw] max-h-safe-dialog p-0 gap-0 print:max-w-none print:w-full print:max-h-none print:shadow-none print:border-0">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-4 py-3 print:hidden">
          <h2 className="text-base font-semibold">
            {t("driver.inspection.title")}
            {ride && <span className="ml-2 font-mono text-xs text-muted-foreground">{ride.ritnummer}</span>}
          </h2>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-1" /> {t("driver.inspection.print")}
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose} aria-label={t("common.close")}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <ScrollArea className="max-h-[80vh] print:max-h-none">
          <div className="p-4 space-y-4 print:p-6">
            {!ride ? (
              <p className="text-sm text-muted-foreground text-center py-12">
                {t("driver.inspection.noRide")}
              </p>
            ) : (
              <>
                <Section title={t("driver.inspection.identity")}>
                  <Row label={t("driver.inspection.company")} value={config.bedrijfsnaam} />
                  <Row label={t("driver.inspection.kbo")} value={config.kboNummer} />
                  <Row label={t("driver.inspection.driver")} value={config.chauffeurNaam} />
                  <Row label={t("driver.inspection.driverPass")} value={config.bestuurderspasnummer} />
                  <Row label={t("driver.inspection.licensePlate")} value={config.nummerplaat} />
                  <Row label={t("driver.inspection.rideId")} value={ride.id} />
                  <Row label={t("driver.inspection.rideNumber")} value={ride.ritnummer} />
                </Section>

                <Section title={t("driver.inspection.rideData")}>
                  <Row label={t("driver.inspection.status")} value={ride.ride_status} />
                  <Row label={t("driver.inspection.pickupTime")} value={fmtTime(ride.pickup_time)} />
                  <Row label={t("driver.inspection.startTime")} value={fmtTime(ride.start_time)} />
                  <Row label={t("driver.inspection.endTime")} value={fmtTime(ride.end_time ?? ride.completed_at)} />
                  <Row label={t("driver.inspection.from")} value={ride.pickup_address} />
                  <Row label={t("driver.inspection.to")} value={ride.dropoff_address} />
                  <Row label={t("driver.inspection.distance")} value={ride.afstand_km !== null ? `${ride.afstand_km} km` : "—"} />
                  <Row label={t("driver.inspection.price")} value={ride.price_eur !== null ? `€ ${Number(ride.price_eur).toFixed(2)}` : "—"} />
                  <Row label={t("driver.inspection.payment")} value={ride.payment_method} />
                  <Row label={t("driver.inspection.contractNumber")} value={ride.contractnummer} />
                  <Row label={t("driver.inspection.contractParty")} value={ride.contractant} />
                  {ride.is_error && (
                    <Row label={t("driver.inspection.errorNote")} value={ride.manager_note ?? "—"} />
                  )}
                </Section>

                <Section title={t("driver.inspection.chironTransmissions")}>
                  {ride.calls.length === 0 ? (
                    <div className="text-sm py-2">
                      <Badge variant="destructive" className="mb-2">
                        {t("driver.inspection.notSent")}
                      </Badge>
                      <p className="text-xs text-muted-foreground">
                        {t("driver.inspection.notSentExplain")}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 py-2">
                      {ride.calls.map((c) => (
                        <CallBlock key={c.id} call={c} t={t} />
                      ))}
                    </div>
                  )}
                </Section>
              </>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
