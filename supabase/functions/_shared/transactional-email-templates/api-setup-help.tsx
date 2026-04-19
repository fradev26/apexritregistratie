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

interface ApiSetupHelpProps {
  companyName?: string
  stage?: number
  dashboardUrl?: string
  supportEmail?: string
}

const ApiSetupHelpEmail = ({
  companyName = 'Uw bedrijf',
  stage = 1,
  dashboardUrl = 'https://apexritregistratie.lovable.app/manager',
  supportEmail = 'support@frades.be',
}: ApiSetupHelpProps) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Hulp nodig met uw API-koppeling bij {SITE_NAME}?</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt={SITE_NAME} width="140" height="auto" style={logo} />
        <Heading style={h1}>Hulp nodig met uw API-koppeling?</Heading>
        <Text style={text}>Beste {companyName},</Text>
        <Text style={text}>
          We merkten dat uw API-koppeling nog niet actief is.
        </Text>
        <Text style={text}>
          Heeft u hulp nodig bij de installatie? Ons team kan u stap voor stap begeleiden,
          of – indien u dat wenst – de volledige setup voor u uitvoeren.
        </Text>
        <Text style={text}>
          Zo bent u zeker dat alles correct werkt en voldoet aan de vereisten.
        </Text>
        <Section style={optionsSection}>
          <Text style={optionsTitle}>👉 Laat ons weten wat u verkiest:</Text>
          <Text style={optionItem}>✅ Hulp bij setup</Text>
          <Text style={optionItem}>✅ Of volledige implementatie door ons</Text>
        </Section>
        <Section style={buttonSection}>
          <Button href={`mailto:${supportEmail}?subject=Hulp%20met%20API-koppeling%20-%20${encodeURIComponent(companyName)}`} style={button}>
            Plan installatie →
          </Button>
        </Section>
        <Section style={buttonSection}>
          <Button href={dashboardUrl} style={secondaryButton}>
            Naar mijn dashboard
          </Button>
        </Section>
        <Text style={footerText}>
          U kan eenvoudig antwoorden op deze email of contact opnemen via {supportEmail}.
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
  component: ApiSetupHelpEmail,
  subject: (data: Record<string, any>) => {
    const stage = data.stage || 1
    const prefix = stage >= 2 ? 'Reminder: ' : ''
    return `${prefix}Hulp nodig met uw API-koppeling?`
  },
  displayName: 'API setup hulp (reminder)',
  previewData: {
    companyName: 'Taxi Brussels NV',
    stage: 2,
    dashboardUrl: 'https://apexritregistratie.lovable.app/manager',
    supportEmail: 'support@frades.be',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const logo = { marginBottom: '24px' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 16px' }
const optionsSection = { backgroundColor: '#ecfdf5', borderRadius: '8px', padding: '16px 20px', margin: '20px 0' }
const optionsTitle = { fontSize: '14px', fontWeight: '600' as const, color: '#065f46', margin: '0 0 8px' }
const optionItem = { fontSize: '14px', color: '#065f46', margin: '0 0 4px' }
const buttonSection = { textAlign: 'center' as const, margin: '12px 0' }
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
const secondaryButton = {
  backgroundColor: '#f1f5f9',
  color: '#0f172a',
  borderRadius: '12px',
  padding: '12px 24px',
  fontSize: '14px',
  fontWeight: '500' as const,
  textDecoration: 'none',
  display: 'inline-block',
}
const footerText = { fontSize: '13px', color: '#94a3b8', lineHeight: '1.5', margin: '16px 0 12px' }
