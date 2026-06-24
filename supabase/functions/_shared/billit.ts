// Shared Billit helpers — payload builder + Peppol identifier resolver.
// Used by send-invoice-to-billit and retry-billit-invoice.

import type Stripe from "https://esm.sh/stripe@18.5.0";

export type PeppolScheme = "0208" | "9925" | "0088" | "0192" | "GLN" | "VAT";

export interface BillingProfile {
  company_name: string | null;
  vat_number: string | null;
  billing_email: string | null;
  contact_name: string | null;
  address_line1: string | null;
  address_line2: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
  peppol_scheme_id: string | null;
  peppol_endpoint_id: string | null;
}

export interface ResolvedPeppol {
  EndpointSchemeID: PeppolScheme;
  EndpointID: string;
  Identifiers: { Type: string; Value: string }[];
}

/**
 * Resolve PEPPOL identifier with priority:
 * 1) explicit peppol_scheme_id + peppol_endpoint_id on billing details
 * 2) companies.peppol_participant_id (format `<scheme>:<value>`)
 * 3) BE VAT → scheme 9925
 * 4) KBO → scheme 0208
 */
export function resolvePeppolIdentifier(
  billing: BillingProfile,
  companyPeppolParticipantId: string | null,
  kboNumber: string | null,
): ResolvedPeppol | null {
  let scheme: string | null = billing.peppol_scheme_id;
  let endpoint: string | null = billing.peppol_endpoint_id;

  if ((!scheme || !endpoint) && companyPeppolParticipantId?.includes(":")) {
    const [s, v] = companyPeppolParticipantId.split(":");
    scheme = scheme ?? s;
    endpoint = endpoint ?? v;
  }

  const cleanedVat = (billing.vat_number ?? "").replace(/[^0-9A-Z]/gi, "").toUpperCase();
  if ((!scheme || !endpoint) && cleanedVat.startsWith("BE") && cleanedVat.length >= 12) {
    scheme = scheme ?? "9925";
    endpoint = endpoint ?? cleanedVat;
  }

  const cleanedKbo = (kboNumber ?? "").replace(/[^0-9]/g, "");
  if ((!scheme || !endpoint) && cleanedKbo.length >= 9) {
    scheme = scheme ?? "0208";
    endpoint = endpoint ?? cleanedKbo;
  }

  if (!scheme || !endpoint) return null;

  const identifiers: { Type: string; Value: string }[] = [
    { Type: `Billit_Identifier_${scheme}`, Value: endpoint },
  ];
  if (cleanedVat) {
    identifiers.push({ Type: "Billit_Identifier_VAT", Value: cleanedVat });
  }
  if (cleanedKbo && scheme !== "0208") {
    identifiers.push({ Type: "Billit_Identifier_0208", Value: cleanedKbo });
  }

  return {
    EndpointSchemeID: scheme as PeppolScheme,
    EndpointID: endpoint,
    Identifiers: identifiers,
  };
}

function fmtDate(epoch: number | null | undefined): string | null {
  if (!epoch) return null;
  return new Date(epoch * 1000).toISOString().slice(0, 10);
}

function fmtDateRange(start?: number | null, end?: number | null): string | null {
  const s = fmtDate(start);
  const e = fmtDate(end);
  if (!s || !e) return null;
  return `Periode: ${s} → ${e}`;
}

export interface BuildBillitOrderInput {
  invoice: Stripe.Invoice;
  billing: BillingProfile;
  peppol: ResolvedPeppol;
  pdfBase64?: string | null;
}

export function buildBillitOrder({ invoice, billing, peppol, pdfBase64 }: BuildBillitOrderInput) {
  const meta = (invoice.metadata ?? {}) as Record<string, string>;
  const paymentRef = meta.billit_order_paymentreference || invoice.number || invoice.id;
  const orderRef = meta.billit_order_reference || null;
  const orderTitle = meta.billit_buyer_reference || null;

  const issueDate = fmtDate((invoice.effective_at ?? invoice.created) as number) ?? fmtDate(invoice.created);
  const dueDate = fmtDate(invoice.due_date) ?? issueDate;

  const orderLines: Record<string, unknown>[] = [];

  for (const line of invoice.lines?.data ?? []) {
    const qty = line.quantity ?? 1;
    const amountExcl = (line.amount_excluding_tax ?? line.amount ?? 0) / 100;
    const unitPrice = qty > 0 ? amountExcl / qty : amountExcl;
    const vatPct = line.tax_rates?.[0]?.percentage ?? 21;
    const periodSuffix = fmtDateRange(line.period?.start, line.period?.end);
    const description = [line.description ?? "Item", periodSuffix].filter(Boolean).join(" — ");

    const baseLine: Record<string, unknown> = {
      Description: description,
      Quantity: qty,
      UnitPriceExcl: Number(unitPrice.toFixed(4)),
      VATPercentage: vatPct,
    };
    if (line.period?.start && line.period?.end) {
      baseLine.InvoicePeriod = {
        StartDate: fmtDate(line.period.start),
        EndDate: fmtDate(line.period.end),
      };
    }
    orderLines.push(baseLine);

    // Discounts → negative orderline with same VAT
    for (const d of line.discount_amounts ?? []) {
      if (!d?.amount) continue;
      orderLines.push({
        Description: `Korting (${d.discount ?? "promo"})`,
        Quantity: 1,
        UnitPriceExcl: -Number((d.amount / 100).toFixed(4)),
        VATPercentage: vatPct,
      });
    }
  }

  // Shipping
  const shippingAmt = (invoice as unknown as { shipping_cost?: { amount_subtotal?: number; amount_tax?: number } }).shipping_cost?.amount_subtotal;
  if (shippingAmt && shippingAmt > 0) {
    orderLines.push({
      Description: "Verzendkosten",
      Quantity: 1,
      UnitPriceExcl: Number((shippingAmt / 100).toFixed(4)),
      VATPercentage: 21,
    });
  }

  const countryCode = (billing.country || "BE").toUpperCase().slice(0, 2);
  const street = [billing.address_line1, billing.address_line2].filter(Boolean).join(", ");

  const payload: Record<string, unknown> = {
    OrderType: "Invoice",
    OrderDirection: "Income",
    OrderNumber: invoice.number ?? invoice.id,
    OrderDate: issueDate,
    ExpiryDate: dueDate,
    Currency: (invoice.currency ?? "eur").toUpperCase(),
    Paymentreference: paymentRef,
    OrderReference: orderRef,
    OrderTitle: orderTitle,
    Customer: {
      Name: billing.company_name,
      PartyType: "Customer",
      VatNumber: billing.vat_number,
      Email: billing.billing_email,
      ContactName: billing.contact_name,
      Street: street,
      Zipcode: billing.postal_code,
      City: billing.city,
      CountryCode: countryCode,
    },
    OrderLines: orderLines,
  };

  if (pdfBase64) {
    (payload as Record<string, unknown>).OrderAttachments = [
      {
        FileName: `${invoice.number ?? invoice.id}.pdf`,
        MimeType: "application/pdf",
        Content: pdfBase64,
      },
    ];
  }

  // Peppol identifier is implicit via Customer.VatNumber for v1/orders.
  void peppol;

  return payload;
}

// ============================================================================
// Manual invoice builder — no Stripe SDK required, uses public.manual_invoices.
// ============================================================================

export interface ManualInvoiceInput {
  invoice_number: string | null;
  plan_name: string;
  vehicle_count: number;
  billing_cycle: string;
  period_start: string; // YYYY-MM-DD
  period_end: string;   // YYYY-MM-DD
  amount_excl_vat: number;
  vat_rate: number;
  amount_incl_vat: number;
  issue_date?: string | null;
  due_date?: string | null;
}

export interface SepaMandateInfo {
  mandate_reference: string;
  billit_mandate_id?: string | null;
  iban: string;
  account_holder_name: string;
  signed_at?: string | null; // ISO date or null → defaults to today
}

export interface BuildBillitOrderManualInput {
  manual: ManualInvoiceInput;
  billing: BillingProfile;
  peppol: ResolvedPeppol;
  pdfBase64?: string | null;
  mandate?: SepaMandateInfo | null;
}

export function buildBillitOrderManual({ manual, billing, peppol, pdfBase64, mandate }: BuildBillitOrderManualInput) {
  const issueDate = manual.issue_date ?? new Date().toISOString().slice(0, 10);
  const dueDate = manual.due_date ?? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const orderNumber = manual.invoice_number ?? `MAN-${Date.now()}`;

  const qty = Math.max(1, manual.vehicle_count || 1);
  const unitPriceExcl = qty > 0 ? manual.amount_excl_vat / qty : manual.amount_excl_vat;
  const cycleLabel = manual.billing_cycle === "yearly" ? "jaar" : "maand";

  const orderLines: Record<string, unknown>[] = [
    {
      Description: `${manual.plan_name} — ${qty} voertuig${qty === 1 ? "" : "en"} (${cycleLabel}) — Periode ${manual.period_start} → ${manual.period_end}`,
      Quantity: qty,
      UnitPriceExcl: Number(unitPriceExcl.toFixed(4)),
      VATPercentage: manual.vat_rate,
      InvoicePeriod: {
        StartDate: manual.period_start,
        EndDate: manual.period_end,
      },
    },
  ];

  const countryCode = (billing.country || "BE").toUpperCase().slice(0, 2);
  const street = [billing.address_line1, billing.address_line2].filter(Boolean).join(", ");

  const customer: Record<string, unknown> = {
    Name: billing.company_name,
    PartyType: "Customer",
    VatNumber: billing.vat_number,
    Email: billing.billing_email,
    ContactName: billing.contact_name,
    Street: street,
    Zipcode: billing.postal_code,
    City: billing.city,
    CountryCode: countryCode,
  };

  const payload: Record<string, unknown> = {
    OrderType: "Invoice",
    OrderDirection: "Income",
    OrderNumber: orderNumber,
    OrderDate: issueDate,
    ExpiryDate: dueDate,
    Currency: "EUR",
    Paymentreference: orderNumber,
    OrderReference: null,
    OrderTitle: `${manual.plan_name} ${manual.period_start} → ${manual.period_end}`,
    Customer: customer,
    OrderLines: orderLines,
  };

  if (pdfBase64) {
    (payload as Record<string, unknown>).OrderAttachments = [
      {
        FileName: `${orderNumber}.pdf`,
        MimeType: "application/pdf",
        Content: pdfBase64,
      },
    ];
  }

  if (mandate) {
    const ref = mandate.mandate_reference;
    if (!ref || ref.length === 0 || ref.length > 35 || !/^[A-Z0-9-]+$/.test(ref)) {
      throw new Error("SEPA_MANDATE_MISSING_OR_NOT_SYNCED");
    }
    const signingDate = (mandate.signed_at ?? new Date().toISOString()).slice(0, 10);
    // Billit doc-conform Direct Debit (Domiciliation) fields.
    payload.PaymentMethod = "Domiciliation";
    customer.DefaultPaymentMethodTC = "Domiciliation";
    customer.DomiciliationMandateID = ref;
    customer.DomiciliationMandateSigningDate = signingDate;
  }

  // Suppress unused-import noise: peppol identifier is implicit via VatNumber for v1/orders.
  void peppol;

  return payload;
}

export async function billitFetch(
  baseUrl: string,
  apiKey: string,
  partyId: string,
  path: string,
  init: { method?: string; body?: unknown; idempotencyKey?: string } = {},
): Promise<{ status: number; body: unknown }> {
  const url = `${baseUrl.replace(/\/$/, "")}${path}`;
  const headers: Record<string, string> = {
    apiKey,
    partyID: partyId,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;
  const res = await fetch(url, {
    method: init.method ?? "POST",
    headers,
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let body: unknown = text;
  try { body = text ? JSON.parse(text) : null; } catch { /* keep text */ }
  return { status: res.status, body };
}

export async function fetchWithRetry(
  fn: () => Promise<{ status: number; body: unknown }>,
  retries = 3,
): Promise<{ status: number; body: unknown }> {
  let last: { status: number; body: unknown } = { status: 0, body: null };
  for (let i = 0; i < retries; i++) {
    last = await fn();
    if (last.status >= 200 && last.status < 300) return last;
    if (last.status >= 400 && last.status < 500 && last.status !== 408 && last.status !== 429) return last;
    await new Promise((r) => setTimeout(r, 500 * Math.pow(2, i)));
  }
  return last;
}
