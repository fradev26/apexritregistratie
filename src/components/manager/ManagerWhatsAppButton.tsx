import { useTranslation } from 'react-i18next';
import { WhatsAppLink } from '@/components/WhatsAppLink';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';

/**
 * Floating support button in the manager dashboard. Support runs only via WhatsApp
 * (see AGENTS.md); this replaces the former in-app AI support chat.
 * App routes never count as an Ads conversion, so no tracking concerns here.
 */
export function ManagerWhatsAppButton() {
  const { t } = useTranslation();
  return (
    <WhatsAppLink
      topic="question"
      className="fixed bottom-4 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-colors hover:bg-[#20BD5A]"
      aria-label={t('whatsapp.ariaLabel')}
      title={t('whatsapp.tooltip')}
    >
      <WhatsAppIcon className="h-7 w-7" />
    </WhatsAppLink>
  );
}

export default ManagerWhatsAppButton;
