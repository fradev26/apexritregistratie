# Bugfix: servermelding van create-manager-user tonen bij registratiefout

## Bevestigd in de code
- `RegistrationForm.tsx` r.121-127: `result?.error || createError.message` → bij niet-2xx is `result` null, dus de klant ziet "Edge Function returned a non-2xx status code".
- `ManagerLoginScreen.tsx` r.105-116: bij `error` alleen `mapAuthErrorToKey(error)`; de servermelding wordt nooit gelezen.
- De server stuurt Nederlandse meldingen (400, 409 `kbo_already_registered`, 429, 500 "Fout bij aanmaken bedrijf" / "Fout bij toewijzen rol" / "Er is een onverwachte fout opgetreden") en twee technische codes: `plan_unavailable` (503) en `registration_failed` (500), allebei in het `error`-veld.
- `errors.generic` bestaat in NL/EN/FR.

## Wijzigingen

### 1. Nieuw: `src/lib/edgeFunctionError.ts`
```ts
import { FunctionsHttpError } from "@supabase/supabase-js";

export interface EdgeFunctionErrorInfo { message?: string; code?: string; status?: number }

const TECHNICAL_CODES = new Set(["plan_unavailable", "registration_failed"]);

export async function readEdgeFunctionError(error: unknown): Promise<EdgeFunctionErrorInfo> {
  if (!(error instanceof FunctionsHttpError)) return {};   // fetch-/relayfout → fallback
  const ctx = (error as { context?: unknown }).context;
  if (!(ctx instanceof Response)) return {};
  const status = ctx.status;
  try {
    const body = await ctx.clone().json();
    if (!body || typeof body !== "object") return { status };
    const raw = typeof body.error === "string" ? body.error.trim() : undefined;
    const code = typeof body.code === "string" ? body.code
      : raw && TECHNICAL_CODES.has(raw) ? raw : undefined;
    const message = raw && !TECHNICAL_CODES.has(raw) ? raw : undefined;
    return { message, code, status };
  } catch {
    return { status };
  }
}

/** Een tekst die we aan de klant mogen tonen, anders de vertaalde fallback. */
export function registrationErrorText(
  info: EdgeFunctionErrorInfo, t: (k: string) => string,
): string {
  if (info.code === "plan_unavailable") return t("errors.registration.planUnavailable");
  if (info.message) return info.message;
  return t("errors.generic");
}
```
`registration_failed` en elke body zonder bruikbare tekst vallen zo op `errors.generic`.

### 2. `RegistrationForm.tsx` (r.121-127)
```ts
if (createError) {
  const info = await readEdgeFunctionError(createError);
  toast.error(registrationErrorText(info, t));
  clearTimeout(timeoutId);
  setIsSubmitting(false);
  return;
}
```
`createError.message` wordt nooit meer getoond. Het succespad, inclusief `trackRegistrationCompleted` en de volgorde, blijft ongewijzigd.

### 3. `ManagerLoginScreen.tsx` (r.105-110)
```ts
if (error) {
  console.error('Registration error');           // geen object/PII loggen
  const info = await readEdgeFunctionError(error);
  if (info.message || info.code) {
    setRegError(registrationErrorText(info, t));
  } else {
    const key = mapAuthErrorToKey(error);
    setRegError(t(`auth.resetPasswordPage.validation.${key}`));
  }
  return;
}
```
Is de server bereikbaar, dan krijgt zijn melding voorrang. Bij een netwerkfout blijft de bestaande vertaalde melding van `mapAuthErrorToKey` gelden, die op `genericAuthError` uitkomt. De tak `data?.error` blijft staan.

### 4. i18n (NL/EN/FR, alleen een nieuwe sleutel)
`errors.registration.planUnavailable`:
- NL: "Het gekozen pakket is tijdelijk niet beschikbaar. Kies een ander pakket of probeer het later opnieuw."
- EN: "The selected plan is temporarily unavailable. Choose another plan or try again later."
- FR: "La formule choisie est temporairement indisponible. Choisissez une autre formule ou réessayez plus tard."

## Tests
- `src/lib/__tests__/edgeFunctionError.test.ts`:
  - een 409-`FunctionsHttpError` met een `Response`-body `{error, code}` geeft message, code en status 409 terug;
  - een body zonder JSON (`text/plain`) geeft alleen status terug, en `registrationErrorText` geeft `errors.generic`;
  - `FunctionsFetchError` en `FunctionsRelayError` geven `{}`, dus de fallback;
  - 503 `plan_unavailable` geeft de planUnavailable-sleutel, 500 `registration_failed` geeft generic;
  - 429 geeft de servertekst "Te veel registraties…".
- `src/components/onboarding/__tests__/RegistrationForm.error.test.tsx`: `supabase.functions.invoke` gemockt met een `FunctionsHttpError` (409, KBO-body). Na het indienen wordt `toast.error` aangeroepen met "Dit KBO-nummer is al geregistreerd…" en nooit met een tekst die "non-2xx" bevat. Er wordt geen conversie-event verstuurd.
- `ManagerLoginScreen`: een gelijkaardige test die de KBO-melding in `regError` toont, als de bestaande testopzet dit toelaat zonder extra wijzigingen.
- Daarna de volledige vitest-suite met `--maxWorkers=2`.
- Controle in de preview: ik registreer op de homepage met het KBO-nummer van een bestaand bedrijf en verwacht de KBO-melding. Daarbij wordt geen account aangemaakt, want de server weigert vóór de aanmaak.

## Diff-omvang
Alleen `src/lib/edgeFunctionError.ts`, `RegistrationForm.tsx`, `ManagerLoginScreen.tsx`, `nl/en/fr.json` (één sleutel) en de testbestanden. Niet gewijzigd: de serverfunctie, analytics/consent, Stripe, de onboarding-wizard en de styling.

## Risico
- `FunctionsHttpError` moet exporteerbaar zijn uit de geïnstalleerde `@supabase/supabase-js`. Is dat niet zo, dan gebruik ik een duck-typecheck op `name === "FunctionsHttpError"` en een `context` met `json`.
