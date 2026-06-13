import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'APEX Tracker'
const LOGO_URL = 'https://sbehsnndszeamowstrya.supabase.co/storage/v1/object/public/email-assets/apex-logo.png'

interface Props {
  companyName?: string
  kbo?: string
  invoiceNumber?: string
  planName?: string
  vehicleCount?: number
  periodStart?: string
  periodEnd?: string
  invoiceCreatedAt?: string
  adminUrl?: string
}

const Email = ({
  companyName = 'Onbekend bedrijf',
  kbo,
  invoiceNumber,
  planName,
  vehicleCount,
  periodStart,
  periodEnd,
  invoiceCreatedAt,
  adminUrl = 'https://apexritregistratie.lovable.app/admin',
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Factuur {invoiceNumber || ''} voor {companyName} is een maand oud</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt={SITE_NAME} width="140" height="auto" style={logo} />
        <Heading style={h1}>Tijd voor een nieuwe maandfactuur</Heading>
        <Text style={text}>
          De vorige maandfactuur voor <strong>{companyName}</strong> is meer dan een maand oud.
          Maak nu de volgende factuur op.
        </Text>
        <Section style={card}>
          <Text style={row}><strong>Bedrijf:</strong> {companyName}</Text>
          {kbo && <Text style={row}><strong>KBO:</strong> {kbo}</Text>}
          {invoiceNumber && <Text style={row}><strong>Vorige factuur:</strong> {invoiceNumber}</Text>}
          {planName && <Text style={row}><strong>Plan:</strong> {planName}</Text>}
          {typeof vehicleCount === 'number' && (
            <Text style={row}><strong>Voertuigen:</strong> {vehicleCount}</Text>
          )}
          {(periodStart || periodEnd) && (
            <Text style={row}><strong>Vorige periode:</strong> {periodStart} → {periodEnd}</Text>
          )}
          {invoiceCreatedAt && (
            <Text style={row}><strong>Opgemaakt op:</strong> {invoiceCreatedAt}</Text>
          )}
        </Section>
        <Section style={buttonSection}>
          <Button href={adminUrl} style={button}>Open admin dashboard →</Button>
        </Section>
        <Text style={footerText}>Automatische interne melding — {SITE_NAME}.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) =>
    `Maandfactuur opmaken voor ${data.companyName || 'klant'}`,
  displayName: 'Interne melding: factuur 1 maand oud',
  previewData: {
    companyName: 'Taxi Brussels NV',
    kbo: 'BE0123.456.789',
    invoiceNumber: 'INV-2026-0042',
    planName: 'Pro',
    vehicleCount: 4,
    periodStart: '01-05-2026',
    periodEnd: '31-05-2026',
    invoiceCreatedAt: '03-05-2026',
    adminUrl: 'https://apexritregistratie.lovable.app/admin',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const logo = { marginBottom: '24px' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const card = { backgroundColor: '#f1f5f9', borderRadius: '8px', padding: '16px 20px', margin: '0 0 20px' }
const row = { fontSize: '14px', color: '#0f172a', margin: '0 0 6px' }
const buttonSection = { textAlign: 'center' as const, margin: '24px 0' }
const button = {
  backgroundColor: 'hsl(142, 71%, 45%)',
  color: '#ffffff',
  borderRadius: '12px',
  padding: '14px 28px',
  fontSize: '15px',
  fontWeight: '600' as const,
  textDecoration: 'none',
  display: 'inline-block',
}
const footerText = { fontSize: '13px', color: '#94a3b8', lineHeight: '1.5', margin: '0 0 12px' }
