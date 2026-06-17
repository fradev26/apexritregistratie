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

// Sprint 3.6 — `billing-trial-ended` template verwijderd: het 7-dagen-trial
// concept bestaat niet meer (pay-on-API-completion model).
export const TEMPLATES: Record<string, TemplateEntry> = {
  'onboarding-reminder': onboardingReminder,
  'api-setup-help': apiSetupHelp,
  'billing-invoice-reminder': billingInvoiceReminder,
}
