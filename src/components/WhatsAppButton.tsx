import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { isNative } from "@/lib/native";
import { isPublicMarketingLocation } from "@/lib/analytics/conversions";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

export { WhatsAppIcon };


const WhatsAppButton = () => {
  const { t } = useTranslation();
  useLocation(); // re-render on navigation so visibility follows the route
  if (isNative() || !isPublicMarketingLocation(window.location)) return null;
  return (
    <div className="fixed bottom-6 right-6 z-50 group">
      {/* Tooltip */}
      <div className="absolute bottom-full right-0 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
        <div className="bg-card text-card-foreground text-sm px-3 py-2 rounded-lg shadow-lg whitespace-nowrap border border-border">
          {t('whatsapp.tooltip')}
        </div>
      </div>

      <WhatsAppLink
        className="h-14 w-14 rounded-full bg-[#25D366] hover:bg-[#20BD5A] text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110 flex items-center justify-center p-0"
        aria-label={t('whatsapp.ariaLabel')}
      >
        <WhatsAppIcon className="h-7 w-7" />
      </WhatsAppLink>
    </div>
  );
};

export default WhatsAppButton;
