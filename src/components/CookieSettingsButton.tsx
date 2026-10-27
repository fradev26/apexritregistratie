import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { showCookieConsentBanner } from './CookieConsentBanner';
import { isNative } from '@/lib/native';
export function CookieSettingsButton() {
  const { t } = useTranslation();
  if (isNative()) return null;
  return <Button variant="link" onClick={showCookieConsentBanner} className="text-muted-foreground h-auto p-0">{t('footer.cookiePrefs')}</Button>;
}
