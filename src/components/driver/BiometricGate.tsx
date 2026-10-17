/**
 * Face ID lock for the native driver app (renders children unchanged on web).
 * - Asks once after a password login whether Face ID may be used.
 * - Locks at cold start and on resume after >5 min in background,
 *   only when armed (password login since last signOut) and pref = on.
 * - Never locks while a ride is started/arrived.
 * - Device without biometry/passcode or Face ID denied in iOS → no lock.
 */
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScanFace } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuthContext } from "@/contexts/AuthContext";
import { isNative } from "@/lib/native";
import { hasActiveTripSafe } from "@/lib/activeTrip";
import {
  authenticate, biometryUsable, decideAsk, decideLock, PASSWORD_LOGIN_EVENT, consumeAskMarker, getBioPref, isArmed,
  LOCK_AFTER_BACKGROUND_MS, setBioPref,
} from "@/lib/biometric";

export function BiometricGate({ children }: { children: ReactNode }) {
  if (!isNative()) return <>{children}</>;
  return <NativeBiometricGate>{children}</NativeBiometricGate>;
}

function NativeBiometricGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user, signOut } = useAuthContext();
  const userId = user?.id ?? null;
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const [askOpen, setAskOpen] = useState(false);
  const backgroundAtRef = useRef<number | null>(null);
  const authBusyRef = useRef(false);

  const tryUnlock = useCallback(async () => {
    if (authBusyRef.current) return;
    authBusyRef.current = true;
    const r = await authenticate(t("driver.biometric.reason"), t("common.cancel"));
    authBusyRef.current = false;
    if (r === "success" || r === "unavailable") setLocked(false);
  }, [t]);

  const shouldLock = useCallback(async (uid: string) => {
    const armed = await isArmed(uid);
    const pref = await getBioPref(uid);
    if (!armed || pref !== "on") return false;
    return decideLock({ armed, pref, usable: await biometryUsable(), activeTrip: await hasActiveTripSafe(uid) });
  }, []);

  // Cold start + one-time question after password login
  useEffect(() => {
    if (!userId) { setChecking(false); setLocked(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const ask = await consumeAskMarker(userId);
        if (ask && decideAsk({ askMarker: ask, pref: await getBioPref(userId), usable: await biometryUsable() })) {
          if (!cancelled) setAskOpen(true);
        } else if (!ask && (await shouldLock(userId))) {
          // Fresh password login (ask marker) never locks immediately
          if (!cancelled) { setLocked(true); void tryUnlock(); }
        }
      } catch { /* never block the app */ }
      if (!cancelled) setChecking(false);
    })();
    return () => { cancelled = true; };
  }, [userId, shouldLock, tryUnlock]);

  // Race fix: SIGNED_IN can mount this gate before markPasswordLogin stored its
  // markers. markPasswordLogin then fires PASSWORD_LOGIN_EVENT → re-run the question check.
  useEffect(() => {
    if (!userId) return;
    const onLogin = async (e: Event) => {
      const uid = (e as CustomEvent<{ userId?: string }>).detail?.userId;
      if (uid !== userId) return;
      try {
        const ask = await consumeAskMarker(userId);
        const show = decideAsk({ askMarker: ask, pref: await getBioPref(userId), usable: await biometryUsable() });
        if (show) setAskOpen(true);
      } catch { /* ignore */ }
    };
    window.addEventListener(PASSWORD_LOGIN_EVENT, onLogin);
    return () => window.removeEventListener(PASSWORD_LOGIN_EVENT, onLogin);
  }, [userId]);

  // Resume after >5 min in background
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const removers: Array<() => void> = [];
    import("@capacitor/app").then(({ App }) => {
      if (cancelled) return;
      const p = App.addListener("pause", () => { backgroundAtRef.current = Date.now(); });
      const r = App.addListener("resume", async () => {
        const since = backgroundAtRef.current;
        backgroundAtRef.current = null;
        if (since == null || Date.now() - since <= LOCK_AFTER_BACKGROUND_MS) return;
        try {
          if (await shouldLock(userId)) { setLocked(true); void tryUnlock(); }
        } catch { /* ignore */ }
      });
      removers.push(() => { void p.then((h) => h.remove()); void r.then((h) => h.remove()); });
    }).catch(() => {});
    return () => { cancelled = true; removers.forEach((f) => f()); };
  }, [userId, shouldLock, tryUnlock]);

  const answer = async (yes: boolean) => {
    setAskOpen(false);
    if (!userId) return;
    if (!yes) { await setBioPref(userId, "off"); return; }
    // Confirm once so iOS shows its Face ID permission prompt now
    const r = await authenticate(t("driver.biometric.reason"), t("common.cancel"));
    await setBioPref(userId, r === "success" ? "on" : "off");
  };

  if (checking) return null;

  if (locked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-background px-6 pt-safe pb-safe text-center">
        <ScanFace className="h-16 w-16 text-primary" aria-hidden />
        <div>
          <h1 className="text-xl font-semibold text-foreground">{t("driver.biometric.lockedTitle")}</h1>
          <p className="text-sm text-muted-foreground mt-2">{t("driver.biometric.lockedBody")}</p>
        </div>
        <Button size="lg" className="w-full max-w-xs" onClick={() => void tryUnlock()}>
          {t("driver.biometric.unlock")}
        </Button>
        <Button
          variant="ghost"
          className="w-full max-w-xs"
          onClick={async () => { setLocked(false); await signOut(); }}
        >
          {t("driver.biometric.usePassword")}
        </Button>
      </div>
    );
  }

  return (
    <>
      {children}
      <AlertDialog open={askOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("driver.biometric.askTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("driver.biometric.askBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => void answer(false)}>{t("driver.biometric.no")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void answer(true)}>{t("driver.biometric.yes")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
