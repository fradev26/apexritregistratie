/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

const LOGO_URL = 'https://sbehsnndszeamowstrya.supabase.co/storage/v1/object/public/email-assets/apex-logo.png'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({ siteName, siteUrl, confirmationUrl }: InviteEmailProps) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>U bent uitgenodigd voor APEX Tracker</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt="APEX Tracker" width="48" height="48" style={logo} />
        <Heading style={h1}>U bent uitgenodigd</Heading>
        <Text style={text}>
          U bent uitgenodigd om deel te nemen aan{' '}
          <Link href={siteUrl} style={link}>
            <strong>APEX Tracker</strong>
          </Link>
          . Klik op de onderstaande knop om de uitnodiging te accepteren en uw account aan te maken.
        </Text>
        <Button style={button} href={confirmationUrl}>
          Uitnodiging accepteren
        </Button>
        <Text style={footer}>
          Als u deze uitnodiging niet verwachtte, kunt u deze e-mail veilig negeren.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default InviteEmail

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '20px 25px' }
const logo = { marginBottom: '20px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: 'hsl(0, 0%, 10%)', margin: '0 0 20px' }
const text = { fontSize: '14px', color: 'hsl(0, 0%, 45%)', lineHeight: '1.5', margin: '0 0 25px' }
const link = { color: 'hsl(142, 71%, 45%)', textDecoration: 'underline' }
const button = { backgroundColor: 'hsl(142, 71%, 45%)', color: 'hsl(0, 0%, 98%)', fontSize: '14px', borderRadius: '12px', padding: '12px 20px', textDecoration: 'none' }
const footer = { fontSize: '12px', color: '#999999', margin: '30px 0 0' }
