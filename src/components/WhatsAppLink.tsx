import { forwardRef, type AnchorHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { whatsappUrl } from '@/config/company';

export type WhatsAppTopic = 'default' | 'question' | 'startup' | 'billing';

interface WhatsAppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** Prefilled message topic; texts live in i18n under whatsapp.messages.*. */
  topic?: WhatsAppTopic;
}

/**
 * The single way customers contact APEX Tracker: a real <a href="https://wa.me/..."> link,
 * so it works without JavaScript, opens WhatsApp directly and is measurable by the delegated click tracker.
 */
export const WhatsAppLink = forwardRef<HTMLAnchorElement, WhatsAppLinkProps>(({ topic = 'default', children, ...rest }, ref) => {
  const { t } = useTranslation();
  return (
    <a ref={ref} href={whatsappUrl(t(`whatsapp.messages.${topic}`))} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
});
WhatsAppLink.displayName = 'WhatsAppLink';

export default WhatsAppLink;
