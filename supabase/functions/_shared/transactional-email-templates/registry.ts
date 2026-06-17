/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  displayName?: string
  previewData?: Record<string, any>
}

import { template as onboardingReminder } from './onboarding-reminder.tsx'
import { template as apiSetupHelp } from './api-setup-help.tsx'
import { template as billingInvoiceReminder } from './billing-invoice-reminder.tsx'
import { template as activationReceipt } from './activation-receipt.tsx'
import { template as apiBrokenAlert } from './api-broken-alert.tsx'
import { template as apiBrokenEscalation } from './api-broken-escalation.tsx'

// Sprint 3.6 — `billing-trial-ended` template verwijderd (7-dagen-trial concept geschrapt).
// Sprint 3.6 fase 4 — `activation-receipt` + `api-broken-alert` toegevoegd.
// Sprint 4 — `api-broken-escalation` toegevoegd voor support-escalatie na 72u broken API.
export const TEMPLATES: Record<string, TemplateEntry> = {
  'onboarding-reminder': onboardingReminder,
  'api-setup-help': apiSetupHelp,
  'billing-invoice-reminder': billingInvoiceReminder,
  'activation-receipt': activationReceipt,
  'api-broken-alert': apiBrokenAlert,
  'api-broken-escalation': apiBrokenEscalation,
}
