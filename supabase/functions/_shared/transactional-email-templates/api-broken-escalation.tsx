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
const SUPPORT_EMAIL = 'support@frades.be'

interface Props {
  companyName?: string
  hoursBroken?: number
  lastErrorAt?: string
  lastErrorCode?: string
  lastErrorMessage?: string
  apiSettingsUrl?: string
}

const Email = ({
  companyName = 'Uw bedrijf',
  hoursBroken = 72,
  lastErrorAt,
  lastErrorCode,
  lastErrorMessage,
  apiSettingsUrl = 'https://apexritregistratie.lovable.app/manager?tab=api',
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Escalatie: Chiron-koppeling al meer dan 72u kapot — support neemt contact op</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt={SITE_NAME} width="140" height="auto" style={logo} />
        <Heading style={h1}>🚨 Escalatie — Chiron-koppeling al {Math.round(hoursBroken)}u kapot</Heading>
        <Text style={text}>Hallo {companyName},</Text>
        <Text style={text}>
          We hebben je {Math.round(hoursBroken / 24)} dagen geleden gewaarschuwd dat je Chiron-koppeling
          niet meer werkt. Sindsdien blijven alle API-aanroepen falen. Je ritten worden
          <strong> nog steeds niet</strong> doorgegeven aan MOW, en je riskeert administratieve sancties.
        </Text>

        <Section style={card}>
          <Text style={cardTitle}>Laatste geregistreerde fout</Text>
          {lastErrorAt && <Text style={row}><strong>Tijdstip:</strong> {lastErrorAt}</Text>}
          {lastErrorCode && <Text style={row}><strong>Foutcode:</strong> {lastErrorCode}</Text>}
          {lastErrorMessage && <Text style={row}><strong>Bericht:</strong> {lastErrorMessage}</Text>}
        </Section>

        <Text style={text}>
          Onze support-engineers zijn nu op de hoogte en nemen binnen het werkschema contact met je op.
          Wil je sneller geholpen worden? Beantwoord deze e-mail of bel ons rechtstreeks.
        </Text>

        <Section style={buttonSection}>
          <Button href={apiSettingsUrl} style={button}>Open API-instellingen →</Button>
        </Section>

        <Text style={footerText}>
          Een kopie van deze e-mail is verstuurd naar {SUPPORT_EMAIL}.
        </Text>
        <Text style={footerText}>
          Het {SITE_NAME} team — {SUPPORT_EMAIL}
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) =>
    `🚨 ${data.companyName || 'Uw bedrijf'} — Chiron-koppeling al >72u kapot (support gealarmeerd)`,
  displayName: 'API kapot — support-escalatie (>72u)',
  previewData: {
    companyName: 'Taxi Brussels NV',
    hoursBroken: 78,
    lastErrorAt: '15-06-2026 22:11',
    lastErrorCode: 'CH1304',
    lastErrorMessage: 'Authentication failed: invalid client_secret',
    apiSettingsUrl: 'https://apexritregistratie.lovable.app/manager?tab=api',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const logo = { marginBottom: '24px' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#7f1d1d', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const card = { backgroundColor: '#fef2f2', borderRadius: '8px', padding: '16px 20px', margin: '0 0 20px', border: '1px solid #fecaca' }
const cardTitle = { fontSize: '13px', fontWeight: '700' as const, color: '#7f1d1d', textTransform: 'uppercase' as const, letterSpacing: '0.04em', margin: '0 0 10px' }
const row = { fontSize: '14px', color: '#0f172a', margin: '0 0 6px' }
const buttonSection = { textAlign: 'center' as const, margin: '24px 0' }
const button = {
  backgroundColor: '#991b1b',
  color: '#ffffff',
  borderRadius: '12px',
  padding: '14px 28px',
  fontSize: '15px',
  fontWeight: '600' as const,
  textDecoration: 'none',
  display: 'inline-block',
}
const footerText = { fontSize: '13px', color: '#94a3b8', lineHeight: '1.5', margin: '0 0 12px' }
