import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RegistrationForm from './RegistrationForm';

const m = vi.hoisted(() => ({ invoke: vi.fn(), signIn: vi.fn(), navigate: vi.fn(), track: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: m.invoke }, auth: { signInWithPassword: m.signIn } } }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => m.navigate }));
vi.mock('@/lib/analytics/conversions', () => ({ trackRegistrationCompleted: m.track }));
vi.mock('@/lib/analytics/attribution', () => ({ getAttributionForSignup: () => null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'nl' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const fill = (password: string) => {
  const inputs = document.querySelectorAll('input');
  const set = (name: string, v: string) => fireEvent.change(document.querySelector(`input[name="${name}"]`)!, { target: { value: v } });
  set('company_name', 'Rolstoel BV'); set('kbo_number', '0123456789'); set('contact_name', 'An Peeters');
  set('contact_email', 'an@example.be'); set('password', password);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(inputs.length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'registration.submit' }));
};

beforeEach(() => { cleanup(); vi.clearAllMocks(); });

describe('landing page registration', () => {
  it('sends the chosen password, signs in immediately and opens the manager onboarding', async () => {
    m.invoke.mockResolvedValue({ data: { success: true, companyId: 'c1' }, error: null });
    m.signIn.mockResolvedValue({ error: null });
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('Sterk1234ab');
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith('/manager'));
    expect(m.invoke.mock.calls[0][1].body.password).toBe('Sterk1234ab');
    expect(m.signIn).toHaveBeenCalledWith({ email: 'an@example.be', password: 'Sterk1234ab' });
    expect(m.track).toHaveBeenCalledTimes(1);
  });

  it('does not sign in or count a conversion when registration fails', async () => {
    m.invoke.mockResolvedValue({ data: { error: 'neutral' }, error: null });
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('Sterk1234ab');
    await waitFor(() => expect(m.invoke).toHaveBeenCalled());
    expect(m.signIn).not.toHaveBeenCalled();
    expect(m.track).not.toHaveBeenCalled();
  });

  it('refuses a weak password before calling the server', async () => {
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('zwak');
    await waitFor(() => expect(screen.getByText('registration.validation.passwordWeak')).toBeTruthy());
    expect(m.invoke).not.toHaveBeenCalled();
  });
});
