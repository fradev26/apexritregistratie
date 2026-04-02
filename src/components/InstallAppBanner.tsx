import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Download, Share, MoreVertical } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'ios' | 'android' | 'desktop';

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/(iPhone|iPad|iPod)/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as unknown as { standalone: boolean }).standalone === true)
  );
}

const DISMISS_KEY = 'install-banner-dismissed';

interface InstallAppBannerProps {
  /** Render a subtler inline variant (no dismiss, smaller) */
  variant?: 'default' | 'inline';
}

export function InstallAppBanner({ variant = 'default' }: InstallAppBannerProps) {
  const { t } = useTranslation();
  const [platform, setPlatform] = useState<Platform>('desktop');
  const [dismissed, setDismissed] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const p = detectPlatform();
    setPlatform(p);

    if (isStandalone()) {
      setDismissed(true);
      return;
    }

    if (p !== 'desktop') {
      const wasDismissed = localStorage.getItem(DISMISS_KEY) === 'true';
      setDismissed(wasDismissed);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISS_KEY, 'true');
  };

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDismissed(true);
      }
      setDeferredPrompt(null);
    }
  };

  // Hide on desktop or when dismissed/standalone
  if (platform === 'desktop' || dismissed) return null;

  if (variant === 'inline') {
    return (
      <div className="mt-4 md:hidden">
        <div className="bg-muted/50 border border-border/50 rounded-lg p-3 text-sm text-muted-foreground">
          <p className="font-medium text-foreground mb-1 flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" />
            {t('installApp.title')}
          </p>
          {platform === 'ios' ? (
            <ol className="list-decimal list-inside space-y-0.5">
              <li className="flex items-center gap-1">
                <Share className="h-3 w-3 inline flex-shrink-0" />
                {t('installApp.iosStep1')}
              </li>
              <li>{t('installApp.iosStep2')}</li>
            </ol>
          ) : (
            deferredPrompt ? (
              <Button size="sm" variant="outline" className="mt-1 h-7 text-xs" onClick={handleInstall}>
                {t('installApp.androidInstall')}
              </Button>
            ) : (
              <ol className="list-decimal list-inside space-y-0.5">
                <li className="flex items-center gap-1">
                  <MoreVertical className="h-3 w-3 inline flex-shrink-0" />
                  {t('installApp.androidStep1')}
                </li>
                <li>{t('installApp.androidStep2')}</li>
              </ol>
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <Alert className="border-primary/20 bg-primary/5 relative">
      <Download className="h-4 w-4 text-primary" />
      <AlertTitle className="text-sm font-medium pr-6">
        {t('installApp.title')}
      </AlertTitle>
      <AlertDescription className="text-sm text-muted-foreground">
        {platform === 'ios' ? (
          <ol className="list-decimal list-inside space-y-1 mt-1">
            <li className="flex items-center gap-1.5">
              <Share className="h-3.5 w-3.5 inline flex-shrink-0" />
              {t('installApp.iosStep1')}
            </li>
            <li>{t('installApp.iosStep2')}</li>
          </ol>
        ) : (
          deferredPrompt ? (
            <Button size="sm" className="mt-2" onClick={handleInstall}>
              <Download className="h-4 w-4 mr-1.5" />
              {t('installApp.androidInstall')}
            </Button>
          ) : (
            <ol className="list-decimal list-inside space-y-1 mt-1">
              <li className="flex items-center gap-1.5">
                <MoreVertical className="h-3.5 w-3.5 inline flex-shrink-0" />
                {t('installApp.androidStep1')}
              </li>
              <li>{t('installApp.androidStep2')}</li>
            </ol>
          )
        )}
      </AlertDescription>
      <button
        onClick={handleDismiss}
        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors"
        aria-label={t('installApp.dismiss')}
      >
        <X className="h-4 w-4" />
      </button>
    </Alert>
  );
}
