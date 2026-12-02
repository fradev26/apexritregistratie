import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RegistrationForm from './RegistrationForm';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { toast } from 'sonner';

const m = vi.hoisted(() => ({ invoke: vi.fn(), signIn: vi.fn(), navigate: vi.fn(), track: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: m.invoke }, auth: { signInWithPassword: m.signIn } } }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => m.navigate }));
vi.mock('@/lib/analytics/conversions', () => ({ trackRegistrationCompleted: m.track }));
vi.mock('@/lib/analytics/attribution', () => ({ getAttributionForSignup: () => null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'nl' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const fill = (password: string, kbo = '0987654493') => {
  const inputs = document.querySelectorAll('input');
  const set = (name: string, v: string) => {
    const input = document.querySelector(`input[name="${name}"]`);
    if (!input) throw new Error(`Missing input: ${name}`);
    fireEvent.change(input, { target: { value: v } });
  };
  set('company_name', 'Rolstoel BV'); set('kbo_number', kbo); set('contact_name', 'An Peeters');
  set('contact_email', 'an@example.be'); set('password', password);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(inputs.length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'registration.submit' }));
};

beforeEach(() => { cleanup(); vi.clearAllMocks(); });

describe('landing page registration', () => {
  it('carries Professional yearly and normalizes a Belgian prefixed KBO to the server', async () => {
    m.invoke.mockResolvedValue({ data: { success: true, companyId: 'c1' }, error: null });
    m.signIn.mockResolvedValue({ error: null });
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} selection={{ plan: 'professional', billing: 'yearly' }} hasChosenPlan /></MemoryRouter>);
    fill('Sterk1234ab', 'BE 1022.876.282');
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith('/manager'));
    expect(m.invoke.mock.calls[0][1].body).toMatchObject({ plan: 'professional', billingCycle: 'yearly', kboNumber: '1022876282', btwNumber: 'BE1022876282' });
  });

  it('defaults a hero registration to Starter monthly', async () => {
    m.invoke.mockResolvedValue({ data: { success: true, companyId: 'c1' }, error: null });
    m.signIn.mockResolvedValue({ error: null });
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('Sterk1234ab');
    await waitFor(() => expect(m.navigate).toHaveBeenCalledWith('/manager'));
    expect(m.invoke.mock.calls[0][1].body).toMatchObject({ plan: 'starter', billingCycle: 'monthly' });
  });

  it('never sends empty required fields to the server', async () => {
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'registration.submit' }));
    await waitFor(() => expect(screen.getAllByText('registration.validation.required').length).toBe(5));
    expect(m.invoke).not.toHaveBeenCalled();
  });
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

  it('shows the server KBO message on a 409 instead of the technical non-2xx text', async () => {
    const msg = 'Dit KBO-nummer is al geregistreerd. Neem contact op met ons supportteam als dit uw bedrijf is.';
    const err = new FunctionsHttpError(new Response(JSON.stringify({ error: msg, code: 'kbo_already_registered' }), { status: 409, headers: { 'Content-Type': 'application/json' } }));
    m.invoke.mockResolvedValue({ data: null, error: err });
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('Sterk1234ab');
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(msg));
    expect(JSON.stringify(vi.mocked(toast.error).mock.calls)).not.toContain('non-2xx');
    expect(m.signIn).not.toHaveBeenCalled();
    expect(m.track).not.toHaveBeenCalled();
  });

  it('refuses a weak password before calling the server', async () => {
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('zwak');
    await waitFor(() => expect(screen.getByText('registration.validation.passwordWeak')).toBeTruthy());
    expect(m.invoke).not.toHaveBeenCalled();
  });

  it('has no separate VAT field and tells the visitor the payment step comes next', () => {
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    expect(document.querySelector('input[name="btw_number"]')).toBeNull();
    expect(screen.getByTestId('btw-derived-note')).toBeTruthy();
    expect(screen.getByTestId('next-step-note')).toBeTruthy();
  });
  it('catches a KBO typo (check digits) before calling the server', async () => {
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('Sterk1234ab', '0987654494');
    await waitFor(() => expect(screen.getByText('registration.validation.kboChecksum')).toBeTruthy());
    expect(m.invoke).not.toHaveBeenCalled();
  });

  it('after a blocked registration shows a way forward: log in, reset password or WhatsApp', async () => {
    const err = new FunctionsHttpError(new Response(JSON.stringify({ error: 'neutral', code: 'registration_blocked' }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
    m.invoke.mockResolvedValue({ data: null, error: err });
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('Sterk1234ab');
    const panel = await screen.findByTestId('registration-error');
    expect(panel.textContent).toContain('errors.registration.blocked');
    expect(screen.getByRole('link', { name: 'registration.errorHelp.login' }).getAttribute('href')).toBe('/manager');
    expect(screen.getByRole('link', { name: 'registration.errorHelp.forgot' }).getAttribute('href')).toBe('/forgot-password?return=/manager');
    expect(screen.getByRole('link', { name: 'registration.errorHelp.whatsapp' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(m.signIn).not.toHaveBeenCalled();
  });

  it('asks for another password when the server rejects it as breached, without login hints', async () => {
    const err = new FunctionsHttpError(new Response(JSON.stringify({ error: 'x', code: 'weak_password' }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
    m.invoke.mockResolvedValue({ data: null, error: err });
    render(<MemoryRouter><RegistrationForm formRef={{ current: null }} /></MemoryRouter>);
    fill('Sterk1234ab');
    const panel = await screen.findByTestId('registration-error');
    expect(panel.textContent).toContain('errors.registration.weakPassword');
    expect(screen.queryByRole('link', { name: 'registration.errorHelp.login' })).toBeNull();
  });
});
