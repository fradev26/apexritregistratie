import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import ContactPage from './ContactPage';

const m = vi.hoisted(() => ({ invoke: vi.fn(), track: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: m.invoke } } }));
vi.mock('@/lib/analytics/conversions', () => ({ trackPublicContactSubmitted: m.track }));
vi.mock('@/components/CookieSettingsButton', () => ({ CookieSettingsButton: () => null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

function submit() {
  for (const [name, value] of [['name', 'Jan Peeters'], ['email', 'jan@example.be'], ['message', 'Ik vraag opstartbegeleiding aan.']]) {
    const input = document.querySelector(`[name="${name}"]`);
    if (!input) throw new Error(`Missing field ${name}`);
    fireEvent.change(input, { target: { value } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'contact.submit' }));
}

describe('startup assistance contact request', () => {
  it('submits URL-selected assistance as contact, not demo', async () => {
    m.invoke.mockResolvedValue({ data: { success: true }, error: null });
    render(<HelmetProvider><MemoryRouter initialEntries={['/contact?onderwerp=opstartbegeleiding']}><ContactPage /></MemoryRouter></HelmetProvider>);
    submit();
    await waitFor(() => expect(m.track).toHaveBeenCalledWith({ success: true }, null, false));
    expect(m.invoke).toHaveBeenCalledWith('send-contact-email', expect.objectContaining({ body: expect.objectContaining({ subject: 'contact.subjects.startup' }) }));
  });
  it('does not count a failed assistance submission', async () => {
    m.invoke.mockResolvedValue({ data: { success: false }, error: null });
    render(<HelmetProvider><MemoryRouter initialEntries={['/contact?onderwerp=opstartbegeleiding']}><ContactPage /></MemoryRouter></HelmetProvider>);
    submit();
    await waitFor(() => expect(m.invoke).toHaveBeenCalled());
    expect(m.track).not.toHaveBeenCalled();
  });
});