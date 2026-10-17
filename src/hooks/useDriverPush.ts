import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuthContext } from "@/contexts/AuthContext";
import { isNative } from "@/lib/native";
import { registerPush } from "@/lib/push";

/** Native only: register for "new ride assigned" pushes; refresh rides on receive/tap. */
export function useDriverPush(driverId: string | null, refetch: () => void) {
  const { t } = useTranslation();
  const { user } = useAuthContext();
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;

  useEffect(() => {
    if (!isNative() || !driverId || !user) return;
    let cleanup: (() => void) | null = null;
    let cancelled = false;
    void registerPush(driverId, user.id, {
      onReceive: () => {
        toast.info(t("driver.push.newRide"));
        refetchRef.current();
      },
      onTap: () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        refetchRef.current();
      },
    }).then((fn) => {
      if (cancelled) fn();
      else cleanup = fn;
    });
    return () => { cancelled = true; cleanup?.(); };
  }, [driverId, user, t]);
}
