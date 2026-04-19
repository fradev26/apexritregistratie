

## Doel
Email naar `taxi@frades.be` enkel wanneer de AI-chatbot detecteert dat een gebruiker echt **gecontacteerd wil worden** (niet bij elke chat). Gebruikersgegevens + transcript meesturen.

## Huidige situatie
- `OnboardingChat` (manager dashboard) → `useOnboardingChat` → roept bij **elke eerste chat-message** `send-chat-notification` aan. Dit is te luidruchtig en bevat geen contactgegevens of transcript.
- Geen intent-detectie, geen rate limiting, geen retry-logging.

## Architectuur

### 1. Intent-detectie via AI tool calling
Breid `onboarding-chat` edge function uit met een **tool-definitie** `notify_human_support`. Het AI-model roept die tool aan wanneer het detecteert dat de gebruiker contact wil. Voordeel: betrouwbaarder dan keyword-matching, werkt in NL/FR/EN, vangt ook subtiele intents ("kan iemand mij bellen?", "ik wil graag een offerte").

```ts
tools: [{
  type: "function",
  function: {
    name: "notify_human_support",
    description: "Triggert wanneer gebruiker menselijk contact wil (bellen, mailen, demo, offerte, hulp van team)",
    parameters: {
      type: "object",
      properties: {
        reason: { type: "string", enum: ["call_request", "email_request", "demo_request", "quote_request", "general_help"] },
        user_name: { type: "string" },
        user_phone: { type: "string" },
        user_email: { type: "string" },
        summary: { type: "string", description: "Korte samenvatting van de vraag" }
      },
      required: ["reason", "summary"]
    }
  }
}]
```

Wanneer het model deze tool aanroept tijdens streaming, geven we een normaal antwoord ("Ik heb uw aanvraag doorgegeven, ons team neemt contact op") + sturen we **server-side** de notificatie-email.

### 2. Verwijder bestaande "first-message" trigger
In `useOnboardingChat.ts` → verwijder het `if (isFirstMessage) supabase.functions.invoke('send-chat-notification', ...)` blok. Email wordt vanaf nu enkel verzonden bij echte intent.

### 3. Email + logging
Refactor bestaande `send-chat-notification` → uitbreiden met:
- **Velden**: naam, email, telefoon, bedrijfsnaam, KBO, intent-reden, AI-samenvatting, **laatste 8 chat-berichten** (transcript), timestamp
- **Onderwerp**: "Nieuwe contactaanvraag via AI chatbot — {reason} — {bedrijf}"
- **Ontvanger**: `taxi@frades.be`
- **Retry**: 3 pogingen met exponential backoff (1s, 3s, 9s) bij Resend-fouten
- **Logging**: insert in `email_send_log` met `template_name='chat_contact_request'` en `status='sent'|'failed'`. Bij definitieve failure → status `dlq`.

### 4. Rate limiting (anti-spam)
Per company: max **1 contactaanvraag per 30 min**. Check via `email_send_log`:
```sql
SELECT count(*) FROM email_send_log 
WHERE template_name = 'chat_contact_request' 
  AND metadata->>'company_id' = $1 
  AND created_at > now() - interval '30 minutes' 
  AND status = 'sent'
```
Bij rate-limit hit: skip email maar log toch met `status='rate_limited'` voor audit.

## Te wijzigen bestanden

1. **`supabase/functions/onboarding-chat/index.ts`** — voeg tool-definitie toe; bij detectie van tool-call in stream → invoke `send-chat-notification` server-side met volledige context (haalt company-info uit DB op via `companyContext.companyId`)
2. **`supabase/functions/send-chat-notification/index.ts`** — uitbreiden met:
   - Nieuwe payload-schema (Zod): naam, email, telefoon, bedrijfsnaam, intent_reason, summary, transcript, company_id
   - Verbeterd email-template (zelfde styling, met transcript-blok)
   - Retry-loop (3x) rond `resend.emails.send`
   - `email_send_log` insert (sent/failed/rate_limited)
   - Rate-limit check vooraf
3. **`src/hooks/useOnboardingChat.ts`** — verwijder de `isFirstMessage` notificatie-call (regels rond `if (isFirstMessage)`)
4. **`supabase/config.toml`** — `send-chat-notification` op `verify_jwt = false` (wordt server-to-server aangeroepen)

## Validatie
- Stuur "wat kost het?" → geen email (info-vraag, geen tool-call)
- Stuur "kan iemand mij bellen op 0470..." → email naar taxi@frades.be met telefoon + transcript
- Stuur 2× achter elkaar contact-request → 2e wordt rate-limited (gelogd, geen email)
- Forceer Resend-fout (tijdelijke 500) → retry 3x, dan log `failed`
- Email bevat: bedrijfsnaam, KBO, contact-info uit chat, samenvatting, laatste 8 berichten

## Wat ik NIET doe
- Geen aparte tabel `chat_contact_requests` — `email_send_log.metadata` volstaat als audit trail
- Geen wijziging aan landingspagina (geen publieke chatbot aanwezig)
- Geen wijziging aan `chat_leads` tabel (ongebruikt, blijft ongemoeid)
- Geen webhook open/click tracking (out of scope)

