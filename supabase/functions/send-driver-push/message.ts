/** Pure helpers for the "new ride assigned" push (testable without network). */
export type Locale = 'nl' | 'en' | 'fr';

const TEXT: Record<Locale, { title: string; at: string; fallback: string }> = {
  nl: { title: 'Nieuwe rit toegewezen', at: 'Ophalen om', fallback: 'Open de app voor de details.' },
  en: { title: 'New ride assigned', at: 'Pickup at', fallback: 'Open the app for details.' },
  fr: { title: 'Nouvelle course attribuée', at: 'Prise en charge à', fallback: "Ouvrez l'application pour les détails." },
};

export function normalizeLocale(v: string | null | undefined): Locale {
  return v === 'en' || v === 'fr' ? v : 'nl';
}

/** Only pickup time (Europe/Brussels) and pickup address — never customer data. */
export function buildMessage(
  locale: Locale,
  pickupTime: string | null,
  pickupAddress: string | null,
): { title: string; body: string } {
  const t = TEXT[locale];
  const parts: string[] = [];
  if (pickupTime) {
    const d = new Date(pickupTime);
    if (!isNaN(d.getTime())) {
      const s = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : `${locale}-BE`, {
        timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
      }).format(d);
      parts.push(`${t.at} ${s}`);
    }
  }
  if (pickupAddress && pickupAddress.trim()) parts.push(pickupAddress.trim());
  return { title: t.title, body: parts.length ? parts.join(' – ') : t.fallback };
}

export type ApnsEnv = 'production' | 'sandbox';

/** Which APNs environments to try for a token, in order. */
export function envOrder(stored: string | null): ApnsEnv[] {
  if (stored === 'sandbox') return ['sandbox'];
  if (stored === 'production') return ['production'];
  return ['production', 'sandbox'];
}

/** What to do with an APNs response. */
export function classify(status: number, reason: string | null):
  'ok' | 'remove' | 'try-other-env' | 'error' {
  if (status === 200) return 'ok';
  if (status === 410 || reason === 'Unregistered') return 'remove';
  if (status === 400 && reason === 'BadDeviceToken') return 'try-other-env';
  return 'error';
}

export type PushKind = 'ride_assigned' | 'ride_open';

const OPEN_TEXT: Record<Locale, { title: string; body: string }> = {
  nl: { title: 'Je rit loopt nog', body: 'Je rit loopt nog – rond hem af in APEX Driver.' },
  en: { title: 'Your ride is still running', body: 'Your ride is still running – complete it in APEX Driver.' },
  fr: { title: 'Votre course est toujours en cours', body: 'Votre course est toujours en cours – terminez-la dans APEX Driver.' },
};

/** "Ride still open" reminder — no ride or customer data. */
export function buildOpenRideMessage(locale: Locale): { title: string; body: string } {
  return OPEN_TEXT[locale];
}
