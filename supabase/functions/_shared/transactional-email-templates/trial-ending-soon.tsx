import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  companyName?: string
  trialEndsAt?: string
  portalUrl?: string
}

const Email = ({ companyName = 'Uw bedrijf', trialEndsAt = '', portalUrl = 'https://apextracker.be/manager?tab=settings' }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw proefperiode eindigt binnenkort</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Nog even, {companyName}</Heading>
        <Text style={text}>
          Uw APEX Tracker proefperiode eindigt op <strong>{trialEndsAt}</strong>. Daarna wordt uw abonnement automatisch geactiveerd via de geregistreerde betaalmethode.
        </Text>
        <Text style={text}>
          Wilt u annuleren of uw betaalmethode aanpassen? Klik hieronder.
        </Text>
        <Section style={btnSection}>
          <Button href={portalUrl} style={button}>Abonnement beheren →</Button>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: () => `Uw proefperiode eindigt binnenkort`,
  displayName: 'Proefperiode bijna voorbij',
  previewData: { companyName: 'Taxi Brussels', trialEndsAt: '01-07-2026' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const btnSection = { textAlign: 'center' as const, margin: '24px 0' }
const button = { backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '10px', padding: '12px 24px', fontSize: '14px', fontWeight: '600' as const, textDecoration: 'none', display: 'inline-block' }
