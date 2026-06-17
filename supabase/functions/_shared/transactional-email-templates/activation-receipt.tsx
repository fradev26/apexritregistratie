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
  planName?: string
  vehicleCount?: number
  billingCycle?: 'monthly' | 'yearly'
  amountExclVat?: string
  amountInclVat?: string
  activatedAt?: string
  nextInvoiceAt?: string
  dashboardUrl?: string
}

const ActivationReceiptEmail = ({
  companyName = 'Uw bedrijf',
  planName = 'Plan',
  vehicleCount = 1,
  billingCycle = 'monthly',
  amountExclVat = '',
  amountInclVat = '',
  activatedAt,
  nextInvoiceAt,
  dashboardUrl = 'https://apexritregistratie.lovable.app/manager?tab=settings',
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Je APEX Tracker abonnement is geactiveerd</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt={SITE_NAME} width="140" height="auto" style={logo} />
        <Heading style={h1}>Je bent live, {companyName}! 🚀</Heading>
        <Text style={text}>
          Je Chiron-koppeling werkt en je {SITE_NAME}-abonnement is zojuist geactiveerd.
          Alle ritten worden vanaf nu live naar MOW gestuurd.
        </Text>

        <Section style={card}>
          <Text style={cardTitle}>Activatiebevestiging</Text>
          <Text style={row}><strong>Plan:</strong> {planName}</Text>
          <Text style={row}><strong>Voertuigen:</strong> {vehicleCount}</Text>
          <Text style={row}><strong>Facturatiecyclus:</strong> {billingCycle === 'yearly' ? 'Jaarlijks (10% korting)' : 'Maandelijks'}</Text>
          {amountExclVat && <Text style={row}><strong>Bedrag excl. BTW:</strong> €{amountExclVat}</Text>}
          {amountInclVat && <Text style={row}><strong>Bedrag incl. 21% BTW:</strong> €{amountInclVat}</Text>}
          {activatedAt && <Text style={row}><strong>Geactiveerd op:</strong> {activatedAt}</Text>}
          {nextInvoiceAt && <Text style={row}><strong>Volgende factuur:</strong> {nextInvoiceAt}</Text>}
        </Section>

        <Text style={text}>
          Je eerste factuur is aangemaakt en zichtbaar in je dashboard onder Abonnement.
        </Text>

        <Section style={buttonSection}>
          <Button href={dashboardUrl} style={button}>Bekijk factuur in dashboard →</Button>
        </Section>

        <Text style={footerText}>
          Vragen over je facturatie? Antwoord op deze e-mail of contacteer support@frades.be.
        </Text>
        <Text style={footerText}>
          Met vriendelijke groet,<br />
          Het {SITE_NAME} team
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ActivationReceiptEmail,
  subject: (data: Record<string, any>) =>
    `${data.companyName || 'Uw bedrijf'} — abonnement geactiveerd`,
  displayName: 'Activatiebevestiging (subscription gestart)',
  previewData: {
    companyName: 'Taxi Brussels NV',
    planName: 'Pro',
    vehicleCount: 4,
    billingCycle: 'monthly',
    amountExclVat: '156,00',
    amountInclVat: '188,76',
    activatedAt: '17-06-2026',
    nextInvoiceAt: '17-07-2026',
    dashboardUrl: 'https://apexritregistratie.lovable.app/manager?tab=settings',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const logo = { marginBottom: '24px' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const card = { backgroundColor: '#ecfdf5', borderRadius: '8px', padding: '16px 20px', margin: '0 0 20px', border: '1px solid #a7f3d0' }
const cardTitle = { fontSize: '13px', fontWeight: '700' as const, color: '#047857', textTransform: 'uppercase' as const, letterSpacing: '0.04em', margin: '0 0 10px' }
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
