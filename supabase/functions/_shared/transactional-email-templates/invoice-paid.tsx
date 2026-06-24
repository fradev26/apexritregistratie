import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  companyName?: string
  invoiceNumber?: string
  amount?: string
  invoicePdfUrl?: string
  peppolSent?: boolean
}

const Email = ({ companyName = 'Uw bedrijf', invoiceNumber = '', amount = '', invoicePdfUrl = '', peppolSent = false }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Factuur {invoiceNumber} betaald</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Bedankt {companyName}</Heading>
        <Text style={text}>
          Factuur <strong>{invoiceNumber}</strong> ten bedrage van <strong>€{amount}</strong> is succesvol betaald.
        </Text>
        {peppolSent && (
          <Section style={badge}>
            <Text style={badgeText}>✓ Factuur ook elektronisch via Peppol bezorgd</Text>
          </Section>
        )}
        {invoicePdfUrl && (
          <Section style={btnSection}>
            <Button href={invoicePdfUrl} style={button}>Factuur (PDF) downloaden →</Button>
          </Section>
        )}
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Factuur ${d.invoiceNumber || ''} betaald`,
  displayName: 'Factuur betaald',
  previewData: { companyName: 'Taxi Brussels', invoiceNumber: 'INV-001', amount: '188,76', peppolSent: true, invoicePdfUrl: 'https://example.com/invoice.pdf' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const badge = { backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', padding: '10px 14px', margin: '0 0 16px' }
const badgeText = { fontSize: '13px', color: '#047857', margin: 0, fontWeight: '600' as const }
const btnSection = { textAlign: 'center' as const, margin: '24px 0' }
const button = { backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '10px', padding: '12px 24px', fontSize: '14px', fontWeight: '600' as const, textDecoration: 'none', display: 'inline-block' }
