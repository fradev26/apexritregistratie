

## Plan: Fix Stripe Webhook Delivery Failures

### Root Cause
The `stripe-webhook` edge function is missing from `supabase/config.toml`. By default, edge functions require JWT authentication. Since Stripe sends webhook requests without a Supabase JWT token, every request is rejected with a **401 Unauthorized** before the function code executes.

This explains:
- Stripe reporting failed webhook deliveries
- Zero logs for the function (the request never reaches the code)

### Fix
**One change in `supabase/config.toml`** -- add the webhook function with JWT verification disabled:

```toml
[functions.stripe-webhook]
verify_jwt = false
```

This is safe because the function already validates requests using Stripe's signature verification (`stripe.webhooks.constructEvent` on line 55), which is the correct authentication method for webhooks.

### What This Fixes
After deployment, Stripe webhook events will reach the function and be processed:
- `customer.subscription.created/updated/deleted` -- syncs subscription status to the `companies` table
- `invoice.payment_failed` -- sends payment failure notifications
- `invoice.upcoming` -- sends upcoming invoice reminders

### No Other Changes Required
The function code itself is correct -- it handles CORS, signature verification, and all event types properly. The only issue is the config gate.

