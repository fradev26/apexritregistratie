import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Img, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'APEX Tracker'
const LOGO_URL = 'https://sbehsnndszeamowstrya.supabase.co/storage/v1/object/public/email-assets/apex-logo.png'

interface Item {
  ritnummer: string
  messageType?: string | null
  label: string
  explanation?: string[]
  deadline?: string | null
}
interface Props {
  companyName?: string
  isAdminCopy?: boolean
  items?: Item[]
  ridesUrl?: string
}

const ChironOutboxAlertEmail = ({
  companyName = 'Uw bedrijf',
  isAdminCopy = false,
  items = [],
  ridesUrl = 'https://apextracker.be/manager?tab=rides',
}: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>{`${items.length} Chiron-melding(en) voor ${companyName}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} width="120" alt={SITE_NAME} style={{ marginBottom: '24px' }} />
        <Heading style={h1}>Chiron-registraties vragen aandacht</Heading>
        <Text style={text}>
          {isAdminCopy ? `Kopie voor support — ${companyName}. ` : ''}
          Onderstaande ritten zijn nog niet correct bij Chiron geregistreerd. Controleer ze in het
          blok "Chiron-berichten die aandacht vragen" bij Ritten.
        </Text>
        {items.map((it, i) => (
          <Section key={i} style={card}>
            <Text style={cardTitle}>Rit {it.ritnummer}{it.messageType ? ` — ${it.messageType}` : ''}</Text>
            <Text style={row}>{it.label}</Text>
            {it.deadline ? <Text style={row}>Uiterlijk aanvullen vóór: {it.deadline}</Text> : null}
            {(it.explanation ?? []).map((e, j) => (<Text key={j} style={small}>{e}</Text>))}
          </Section>
        ))}
        <Section style={{ textAlign: 'center' as const, margin: '24px 0' }}>
          <Button href={ridesUrl} style={button}>Naar Ritten →</Button>
        </Section>
        <Text style={footer}>
          Je krijgt maximaal één bundelmail per kwartier. Het {SITE_NAME} team — support@frades.be
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ChironOutboxAlertEmail,
  subject: (d: Record<string, any>) =>
    `${d.isAdminCopy ? '[SUPPORT] ' : ''}${d.companyName || 'Uw bedrijf'} — ${(d.items ?? []).length} Chiron-melding(en)`,
  displayName: 'Chiron-meldingen (bundel)',
  previewData: {
    companyName: 'Taxi Brussels NV',
    items: [
      { ritnummer: 'R-1001', messageType: 'aankomst', label: 'Moet gecorrigeerd worden', explanation: ['CH1400: voorbeeld'] },
      { ritnummer: 'R-1002', messageType: 'aankomst', label: 'Rit zonder aankomst — termijn verloopt binnen 24 uur', deadline: '03-10-2026 14:00' },
    ],
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '22px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const card = { backgroundColor: '#f8fafc', borderRadius: '8px', padding: '12px 16px', margin: '0 0 12px', border: '1px solid #e2e8f0' }
const cardTitle = { fontSize: '14px', fontWeight: '700' as const, color: '#0f172a', margin: '0 0 4px' }
const row = { fontSize: '14px', color: '#0f172a', margin: '0 0 4px' }
const small = { fontSize: '13px', color: '#475569', margin: '0 0 4px' }
const button = { backgroundColor: '#0f172a', color: '#ffffff', borderRadius: '12px', padding: '14px 28px', fontSize: '15px', fontWeight: '600' as const, textDecoration: 'none', display: 'inline-block' }
const footer = { fontSize: '13px', color: '#94a3b8', lineHeight: '1.5', margin: '0 0 12px' }
