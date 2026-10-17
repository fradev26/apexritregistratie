import { useState, useEffect } from 'react';
import { isNative } from '@/lib/native';
import { useTranslation } from 'react-i18next';
import { X, Download } from 'lucide-react';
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

  if (isNative() || platform === 'desktop' || dismissed) return null;

  const stepsContent = platform === 'ios' ? (
    <ol className="list-decimal list-inside space-y-1 text-sm">
      <li>{t('installApp.iosStep1')}</li>
      <li>{t('installApp.iosStep2')}</li>
    </ol>
  ) : deferredPrompt ? (
    <Button size="sm" className="mt-2 gap-1.5" onClick={handleInstall}>
      <Download className="h-4 w-4" />
      {t('installApp.androidInstall')}
    </Button>
  ) : (
    <ol className="list-decimal list-inside space-y-1 text-sm">
      <li>{t('installApp.androidStep1')}</li>
      <li>{t('installApp.androidStep2')}</li>
    </ol>
  );

  if (variant === 'inline') {
    return (
      <div className="mt-4 md:hidden">
        <div className="bg-primary/10 border border-primary/20 rounded-lg p-3 text-sm">
          <p className="font-semibold text-foreground mb-1.5 flex items-center gap-1.5">
            <Download className="h-4 w-4 text-primary" />
            {t('installApp.title')}
          </p>
          <div className="text-muted-foreground">{stepsContent}</div>
        </div>
      </div>
    );
  }

  return (
    <Alert className="border-primary/20 bg-primary/10 relative">
      <Download className="h-4 w-4 text-primary" />
      <AlertTitle className="text-sm font-semibold pr-6">
        {t('installApp.title')}
      </AlertTitle>
      <AlertDescription className="text-muted-foreground mt-1">
        {stepsContent}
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