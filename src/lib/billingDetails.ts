import { z } from 'zod';

// EU country codes (ISO-2). Includes BE for default.
export const EU_COUNTRIES = [
  'BE','NL','FR','DE','LU','IT','ES','PT','AT','IE','FI','SE','DK','PL',
  'CZ','SK','HU','RO','BG','GR','HR','SI','EE','LV','LT','MT','CY',
] as const;

// Generic permissive EU VAT format. Country-specific BE check below.
const VAT_GENERIC = /^[A-Z]{2}[A-Z0-9]{2,12}$/;
const VAT_BE = /^BE[01]\d{9}$/;

const PEPPOL_ID = /^\d{4}:[A-Za-z0-9._\-:]+$/;

export const billingDetailsSchema = z.object({
  company_name: z.string().trim().min(1, 'company_name_required').max(200),
  vat_number: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.\-]/g, '').toUpperCase())
    .refine((v) => v === '' || VAT_GENERIC.test(v), 'vat_invalid')
    .refine(
      (v) => v === '' || !v.startsWith('BE') || VAT_BE.test(v),
      'vat_be_invalid'
    )
    .optional()
    .or(z.literal('')),
  address_line1: z.string().trim().min(1, 'address_required').max(200),
  address_line2: z.string().trim().max(200).optional().or(z.literal('')),
  postal_code: z.string().trim().min(1, 'postal_required').max(20),
  city: z.string().trim().min(1, 'city_required').max(100),
  country: z.string().trim().length(2, 'country_required').toUpperCase().default('BE'),
  billing_email: z.string().trim().email('email_invalid').max(255),
  contact_name: z.string().trim().min(1, 'contact_required').max(120),
  peppol_id: z
    .string()
    .trim()
    .refine((v) => v === '' || PEPPOL_ID.test(v), 'peppol_invalid')
    .optional()
    .or(z.literal('')),
});

export type BillingDetailsInput = z.input<typeof billingDetailsSchema>;
export type BillingDetails = z.infer<typeof billingDetailsSchema>;

export interface StoredBillingDetails extends BillingDetails {
  company_id: string;
  stripe_customer_id: string | null;
  synced_to_stripe_at: string | null;
  created_at: string;
  updated_at: string;
}

export function isValidVatForCountry(vat: string | null | undefined): boolean {
  if (!vat) return false;
  const cleaned = vat.replace(/[\s.\-]/g, '').toUpperCase();
  if (cleaned.startsWith('BE')) return VAT_BE.test(cleaned);
  return VAT_GENERIC.test(cleaned);
}
