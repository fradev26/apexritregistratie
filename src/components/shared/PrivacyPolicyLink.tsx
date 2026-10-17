/**
 * Link to the privacy policy. Required by Apple (App Review 5.1.1): the policy
 * must be reachable from inside the app. Native → in-app Safari sheet, web → new tab.
 */
import { useTranslation } from "react-i18next";
import { openExternal } from "@/lib/native";

export const PRIVACY_POLICY_URL = "https://apextracker.be/privacybeleid";

export function PrivacyPolicyLink({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <a
      href={PRIVACY_POLICY_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.preventDefault();
        void openExternal(PRIVACY_POLICY_URL);
      }}
      className={`text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground ${className}`}
    >
      {t("footer.privacy")}
    </a>
  );
}
