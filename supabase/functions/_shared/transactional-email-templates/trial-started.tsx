import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  companyName?: string
  trialEndsAt?: string
  amount?: string
  dashboardUrl?: string
}

const Email = ({ companyName = 'Uw bedrijf', trialEndsAt = '', amount = '', dashboardUrl = 'https://apextracker.be/manager' }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw 7-daagse APEX Tracker proefperiode is gestart</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Welkom {companyName}!</Heading>
        <Text style={text}>
          Uw 7-daagse proefperiode is actief. U heeft volledige toegang tot APEX Tracker tot <strong>{trialEndsAt}</strong>.
        </Text>
        <Section style={card}>
          <Text style={row}><strong>Einde proefperiode:</strong> {trialEndsAt}</Text>
          {amount && <Text style={row}><strong>Automatische afschrijving:</strong> €{amount}</Text>}
          <Text style={row}>Wij gebruiken de betaalmethode die u tijdens registratie heeft ingegeven.</Text>
        </Section>
        <Section style={btnSection}>
          <Button href={dashboardUrl} style={button}>Naar dashboard →</Button>
        </Section>
        <Text style={footer}>Wijzig of annuleer uw abonnement vóór het einde van de proefperiode via uw dashboard.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Uw APEX Tracker proefperiode is gestart`,
  displayName: 'Proefperiode gestart',
  previewData: { companyName: 'Taxi Brussels', trialEndsAt: '01-07-2026', amount: '188,76' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const card = { backgroundColor: '#f1f5f9', borderRadius: '8px', padding: '16px 20px', margin: '0 0 20px' }
const row = { fontSize: '14px', color: '#0f172a', margin: '0 0 6px' }
const btnSection = { textAlign: 'center' as const, margin: '24px 0' }
const button = { backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '10px', padding: '12px 24px', fontSize: '14px', fontWeight: '600' as const, textDecoration: 'none', display: 'inline-block' }
const footer = { fontSize: '13px', color: '#94a3b8', lineHeight: '1.5', margin: '0 0 12px' }
