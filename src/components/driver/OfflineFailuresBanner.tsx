/**
 * Blijvende banner zolang er offline ritacties zijn die de server geweigerd heeft.
 * Die acties worden nooit stil verwijderd: ze staan als taak bij de manager.
 */
import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { getFailedOfflineActions, OFFLINE_FAILURES_EVENT } from "@/lib/chironApi";
import type { PendingRideAction } from "@/types/driver";

export function OfflineFailuresBanner() {
  const [items, setItems] = useState<PendingRideAction[]>([]);

  useEffect(() => {
    let alive = true;
    const load = () => getFailedOfflineActions().then((l) => alive && setItems(l)).catch(() => undefined);
    load();
    const t = window.setInterval(load, 30_000);
    window.addEventListener(OFFLINE_FAILURES_EVENT, load);
    return () => { alive = false; window.clearInterval(t); window.removeEventListener(OFFLINE_FAILURES_EVENT, load); };
  }, []);

  if (!items.length) return null;
  return (
    <div role="alert" aria-live="assertive" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
        <div className="space-y-1">
          <p className="font-medium">
            {items.length === 1 ? "1 offline ritactie werd geweigerd" : `${items.length} offline ritacties werden geweigerd`} — uw manager is verwittigd.
          </p>
          <ul className="text-xs space-y-0.5">
            {items.map((i) => (
              <li key={i.id}>
                {i.action.kind === "start" ? "Vertrek" : "Aankomst"} {new Date(i.action.ts).toLocaleString("nl-BE", { timeZone: "Europe/Brussels" })}: {i.errorMessage ?? i.errorCode}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
