import { useState, useEffect, forwardRef } from "react";
import { useTranslation } from 'react-i18next';
import { isNative } from "@/lib/native";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Switch } from '@/components/ui/switch';
import { COOKIE_CONSENT_KEY, COOKIE_CONSENT_SHOW_EVENT, readConsent, saveConsent, type ConsentPreferences } from '@/lib/analytics/consent';
import { updateConsent } from '@/lib/analytics/gtag';
export { COOKIE_CONSENT_KEY, COOKIE_CONSENT_SHOW_EVENT };
const CookieConsentBanner = forwardRef<HTMLDivElement, Record<string, never>>((_, ref) => {
  const { t, i18n } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [functional, setFunctional] = useState(false);
  useEffect(() => {
    if (isNative()) return;
    const show = (panel: boolean) => {
      const p = readConsent(); setAnalytics(p?.analytics ?? false); setMarketing(p?.marketing ?? false); setFunctional(p?.functional ?? false);
      setSettings(panel); setIsVisible(true);
    };
    const handleShow = () => show(true);
    window.addEventListener(COOKIE_CONSENT_SHOW_EVENT, handleShow);
    const timer = !readConsent() ? setTimeout(() => show(false), 500) : undefined;
    const handleStorage = (event: StorageEvent) => { if (event.key === COOKIE_CONSENT_KEY) { if (readConsent()) setIsVisible(false); else show(false); } };
    window.addEventListener('storage', handleStorage);
    return () => { clearTimeout(timer); window.removeEventListener(COOKIE_CONSENT_SHOW_EVENT, handleShow); window.removeEventListener('storage', handleStorage); };
  }, []);
  const choose = (functional: boolean, analytics: boolean, marketing: boolean) => {
    if (isNative()) return;
    const prefs: ConsentPreferences = { version: 2, essential: true, functional, analytics, marketing, timestamp: new Date().toISOString() };
    saveConsent(prefs, i18n.language); updateConsent(prefs);
    setIsVisible(false); setSettings(false);
  };
  if (isNative() || !isVisible) return null;
  return <div ref={ref} className="fixed bottom-0 left-0 right-0 z-[100] p-3 md:p-6" role="region" aria-label={t('cookieConsent.title')}>
    <div className="cookie-consent mx-auto max-h-[85dvh] max-w-5xl overflow-y-auto p-4 md:p-5">
      <div className={settings ? undefined : 'gap-8 md:flex md:items-center'}>
      <div className="flex-1">
      <h2 className="mb-1 font-semibold">{t('cookieConsent.title')}</h2>
      <p className="mb-3 text-[13px] leading-snug md:mb-0 md:text-sm">{t('cookieConsent.message')} {' '}<Link to="/cookiebeleid" className="underline">{t('cookieConsent.more')}</Link></p>
      </div>
      {settings && <div className="mt-4 space-y-4 mb-5 border-t border-current/20 pt-4">
        <div className="flex items-center justify-between gap-4"><label htmlFor="essential-consent">{t('cookieConsent.essential')}</label><Switch id="essential-consent" checked disabled /></div>
        <div className="flex items-center justify-between gap-4"><label htmlFor="analytics-consent">{t('cookieConsent.analytics')}</label><Switch id="analytics-consent" checked={analytics} onCheckedChange={setAnalytics} /></div>
        <div className="flex items-center justify-between gap-4"><label htmlFor="marketing-consent">{t('cookieConsent.marketing')}</label><Switch id="marketing-consent" checked={marketing} onCheckedChange={setMarketing} /></div>
        <Button variant="cookieEssential" onClick={() => choose(functional, analytics, marketing)} className="w-full">{t('cookieConsent.save')}</Button>
      </div>}
      <div className="shrink-0">
      <div className="grid grid-cols-2 gap-3">
        <Button variant="cookieAccept" onClick={() => choose(true,true,true)} className="h-auto min-h-11 py-2 whitespace-normal">{t('cookieConsent.accept')}</Button>
        <Button variant="cookieEssential" onClick={() => choose(false,false,false)} className="h-auto min-h-11 py-2 whitespace-normal">{t('cookieConsent.reject')}</Button>
      </div>
      <Button variant="link" className="cookie-settings h-auto p-0 mt-2" onClick={() => setSettings(true)}>{t('cookieConsent.settings')}</Button>
      </div>
      </div>
    </div>
  </div>;
});
CookieConsentBanner.displayName = 'CookieConsentBanner';
export const showCookieConsentBanner = () => {
  if (isNative()) return;
  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_SHOW_EVENT));
};
export default CookieConsentBanner;
