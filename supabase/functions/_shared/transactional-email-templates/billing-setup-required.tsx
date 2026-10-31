import * as React from 'npm:react@18.3.1';
import { Html, Head, Preview, Body, Container, Heading, Text, Button } from 'npm:@react-email/components@0.0.22';
import type { TemplateEntry } from './registry.ts';

const copy = {
  nl: { title: 'Facturatie in orde brengen', subject: 'Actie nodig: facturatie van APEX Tracker instellen vóór', body: 'We stappen over op automatische facturatie via Stripe (SEPA-domiciliëring of kaart). Stel dit in via het manager-dashboard.', suspension: 'Na deze deadline worden het dashboard en het starten van nieuwe ritten opgeschort tot dit geregeld is. Lopende ritten kunnen altijd afgerond worden.', button: 'Open manager-dashboard', questions: 'Vragen' },
  en: { title: 'Set up billing', subject: 'Action required: set up APEX Tracker billing before', body: 'We are moving to automatic billing through Stripe (SEPA Direct Debit or card). Set this up in the manager dashboard.', suspension: 'After this deadline, the dashboard and starting new trips will be suspended until billing is arranged. Trips already in progress can always be completed.', button: 'Open manager dashboard', questions: 'Questions' },
  fr: { title: 'Configurer la facturation', subject: 'Action requise : configurer la facturation APEX Tracker avant le', body: 'Nous passons à la facturation automatique via Stripe (domiciliation SEPA ou carte). Configurez-la dans le tableau de bord gestionnaire.', suspension: 'Après cette échéance, le tableau de bord et le démarrage de nouvelles courses seront suspendus jusqu’à régularisation. Les courses déjà en cours peuvent toujours être terminées.', button: 'Ouvrir le tableau de bord gestionnaire', questions: 'Questions' },
};
function language(value: unknown): keyof typeof copy { return value === 'en' || value === 'fr' ? value : 'nl'; }
interface Props { companyName?: string; deadline?: string; language?: string; managerUrl?: string }
function Email({ companyName = '', deadline = '—', language: lang, managerUrl = 'https://apextracker.be/manager' }: Props) {
  const locale = language(lang); const c = copy[locale];
  return <Html lang={locale}><Head /><Preview>{c.subject} {deadline}</Preview><Body style={body}><Container style={container}>
    <Text>APEX Tracker</Text><Heading>{c.title}</Heading><Text>{companyName}</Text><Text>{c.body}</Text>
    <Text><strong>{c.subject} {deadline}</strong></Text><Text>{c.suspension}</Text>
    <Button href={managerUrl} style={button}>{c.button}</Button><Text>{c.questions}: taxi@frades.be</Text>
  </Container></Body></Html>;
}
export const template = { component: Email, subject: data => `${copy[language(data.language)].subject} ${data.deadline ?? '—'}`, displayName: 'Facturatie instellen (NL/EN/FR)', previewData: { companyName: 'Voorbeeld Taxi', deadline: '14 november 2026 10:00', language: 'nl', managerUrl: 'https://apextracker.be/manager' } } satisfies TemplateEntry;
const body = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' };
const container = { maxWidth: '560px', padding: '32px 24px', margin: '0 auto' };
const button = { backgroundColor: 'hsl(142,71%,45%)', color: '#ffffff', padding: '14px 24px', borderRadius: '6px', textDecoration: 'none' };