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

interface OnboardingReminderProps {
  companyName?: string
  managerEmail?: string
  incompleteSteps?: string[]
  loginUrl?: string
}

const OnboardingReminderEmail = ({
  companyName = 'Uw bedrijf',
  managerEmail,
  incompleteSteps = [],
  loginUrl = 'https://apexritregistratie.lovable.app/manager',
}: OnboardingReminderProps) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw onboarding bij {SITE_NAME} is nog niet voltooid — rond deze nu af</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt={SITE_NAME} width="140" height="auto" style={logo} />
        <Heading style={h1}>Onboarding bijna klaar, {companyName}!</Heading>
        <Text style={text}>
          U bent begonnen met de registratie van {companyName} op {SITE_NAME}, maar er zijn nog een aantal stappen die afgerond moeten worden
          voordat u volledig operationeel bent.
        </Text>
        {incompleteSteps.length > 0 && (
          <Section style={stepsSection}>
            <Text style={stepsTitle}>Nog af te ronden:</Text>
            {incompleteSteps.map((step, i) => (
              <Text key={i} style={stepItem}>⚠️ {step}</Text>
            ))}
          </Section>
        )}
        <Text style={text}>
          Het voltooien van deze stappen is essentieel om te voldoen aan de Chiron-regelgeving
          en om boetes te vermijden.
        </Text>
        <Section style={buttonSection}>
          <Button href={loginUrl} style={button}>
            Onboarding afronden →
          </Button>
        </Section>
        <Text style={footerText}>
          Heeft u hulp nodig? Neem contact op via support@frades.be of gebruik de chatfunctie in uw dashboard.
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
  component: OnboardingReminderEmail,
  subject: (data: Record<string, any>) =>
    `${data.companyName || 'Uw bedrijf'} — onboarding nog niet voltooid`,
  displayName: 'Onboarding herinnering (48u)',
  previewData: {
    companyName: 'Taxi Brussels NV',
    incompleteSteps: [
      'Abonnement activeren',
      'Voertuigen & chauffeurs toevoegen',
    ],
    loginUrl: 'https://apexritregistratie.lovable.app/manager',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const logo = { marginBottom: '24px' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const stepsSection = { backgroundColor: '#fef3c7', borderRadius: '8px', padding: '16px 20px', margin: '0 0 20px' }
const stepsTitle = { fontSize: '14px', fontWeight: '600' as const, color: '#92400e', margin: '0 0 8px' }
const stepItem = { fontSize: '14px', color: '#92400e', margin: '0 0 4px' }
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
