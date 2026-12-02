import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import ContactPage from './ContactPage';

vi.mock('@/components/CookieSettingsButton', () => ({ CookieSettingsButton: () => null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);

const renderAt = (url: string) =>
  render(<HelmetProvider><MemoryRouter initialEntries={[url]}><ContactPage /></MemoryRouter></HelmetProvider>);

describe('contact page (WhatsApp only)', () => {
  it('offers WhatsApp as the contact channel and has no contact form', () => {
    renderAt('/contact');
    const link = screen.getByTestId('contact-whatsapp');
    expect(link.getAttribute('href')).toBe('https://wa.me/32495816007?text=whatsapp.messages.question');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(document.querySelector('form')).toBeNull();
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('legacy startup-assistance links prefill the startup message', () => {
    renderAt('/contact?onderwerp=opstartbegeleiding');
    expect(screen.getByTestId('contact-whatsapp').getAttribute('href')).toBe('https://wa.me/32495816007?text=whatsapp.messages.startup');
    expect(screen.getByTestId('contact-whatsapp').getAttribute('data-whatsapp-topic')).toBe('startup');
  });

  it('keeps the legally required company details visible', () => {
    renderAt('/contact');
    expect(screen.getByText('info@apextracker.be')).toBeTruthy();
    expect(screen.getByText(/BE1022876282/)).toBeTruthy();
  });
});
