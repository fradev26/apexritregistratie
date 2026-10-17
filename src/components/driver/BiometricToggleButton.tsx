/** Header button to turn the Face ID lock on/off later (native only). */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScanFace } from "lucide-react";
import { toast } from "sonner";
import { useAuthContext } from "@/contexts/AuthContext";
import { isNative } from "@/lib/native";
import { authenticate, biometryUsable, getBioPref, setBioPref } from "@/lib/biometric";

export function BiometricToggleButton() {
  const { t } = useTranslation();
  const { user } = useAuthContext();
  const [usable, setUsable] = useState(false);
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!isNative() || !user) return;
    let cancelled = false;
    (async () => {
      const u = await biometryUsable();
      const p = await getBioPref(user.id);
      if (!cancelled) { setUsable(u); setOn(p === "on"); }
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  if (!isNative() || !usable || !user) return null;

  const toggle = async () => {
    if (on) {
      await setBioPref(user.id, "off");
      setOn(false);
      toast.success(t("driver.biometric.turnedOff"));
      return;
    }
    const r = await authenticate(t("driver.biometric.reason"), t("common.cancel"));
    if (r === "success") {
      await setBioPref(user.id, "on");
      setOn(true);
      toast.success(t("driver.biometric.turnedOn"));
    } else if (r === "unavailable") {
      toast.error(t("driver.biometric.unavailable"));
    }
  };

  return (
    <button
      onClick={() => void toggle()}
      className={`flex items-center justify-center w-10 h-10 rounded-full bg-muted/50 hover:bg-muted transition-colors ${on ? "text-primary" : "text-muted-foreground"}`}
      aria-pressed={on}
      aria-label={on ? t("driver.biometric.toggleOff") : t("driver.biometric.toggleOn")}
    >
      <ScanFace className="h-5 w-5" aria-hidden />
    </button>
  );
}
