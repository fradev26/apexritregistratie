/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

const LOGO_URL = 'https://sbehsnndszeamowstrya.supabase.co/storage/v1/object/public/email-assets/apex-logo.png'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Uw verificatiecode voor APEX Tracker</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt="APEX Tracker" width="48" height="48" style={logo} />
        <Heading style={h1}>Bevestig uw identiteit</Heading>
        <Text style={text}>Gebruik onderstaande code om uw identiteit te bevestigen:</Text>
        <Text style={codeStyle}>{token}</Text>
        <Text style={footer}>
          Deze code verloopt binnenkort. Als u dit niet heeft aangevraagd, kunt u deze e-mail veilig negeren.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '20px 25px' }
const logo = { marginBottom: '20px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: 'hsl(0, 0%, 10%)', margin: '0 0 20px' }
const text = { fontSize: '14px', color: 'hsl(0, 0%, 45%)', lineHeight: '1.5', margin: '0 0 25px' }
const codeStyle = { fontFamily: 'Courier, monospace', fontSize: '22px', fontWeight: 'bold' as const, color: 'hsl(142, 71%, 45%)', margin: '0 0 30px' }
const footer = { fontSize: '12px', color: '#999999', margin: '30px 0 0' }
