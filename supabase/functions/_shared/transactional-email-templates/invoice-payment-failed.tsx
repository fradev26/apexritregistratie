import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  companyName?: string
  invoiceNumber?: string
  amount?: string
  hostedInvoiceUrl?: string
}

const Email = ({ companyName = 'Uw bedrijf', invoiceNumber = '', amount = '', hostedInvoiceUrl = '' }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Betaling factuur {invoiceNumber} mislukt</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Betaling mislukt</Heading>
        <Text style={text}>
          Beste {companyName}, de betaling van factuur <strong>{invoiceNumber}</strong> ten bedrage van <strong>€{amount}</strong> is mislukt.
        </Text>
        <Section style={alert}>
          <Text style={alertText}>
            Uw Chiron-koppeling wordt gepauzeerd indien de factuur niet binnen 7 dagen wordt voldaan. Gelieve uw betaalmethode te controleren.
          </Text>
        </Section>
        {hostedInvoiceUrl && (
          <Section style={btnSection}>
            <Button href={hostedInvoiceUrl} style={button}>Nu betalen →</Button>
          </Section>
        )}
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Betaling factuur ${d.invoiceNumber || ''} mislukt`,
  displayName: 'Betaling mislukt',
  previewData: { companyName: 'Taxi Brussels', invoiceNumber: 'INV-001', amount: '188,76', hostedInvoiceUrl: 'https://invoice.stripe.com/x' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#b91c1c', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const alert = { backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 16px', margin: '0 0 20px' }
const alertText = { fontSize: '14px', color: '#991b1b', margin: 0 }
const btnSection = { textAlign: 'center' as const, margin: '24px 0' }
const button = { backgroundColor: '#dc2626', color: '#ffffff', borderRadius: '10px', padding: '14px 28px', fontSize: '15px', fontWeight: '600' as const, textDecoration: 'none', display: 'inline-block' }
