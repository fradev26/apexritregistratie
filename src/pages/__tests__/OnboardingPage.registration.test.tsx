import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const { stub } = vi.hoisted(() => ({ stub: () => ({ default: () => null }) }));
vi.mock('@/components/onboarding/Navbar', stub);
vi.mock('@/components/onboarding/FactsSection', stub);
vi.mock('@/components/onboarding/StepsSection', stub);
vi.mock('@/components/onboarding/ManagerWorkflowSection', stub);
vi.mock('@/components/onboarding/DriverAppSection', stub);
vi.mock('@/components/onboarding/InspectionSection', stub);
vi.mock('@/components/onboarding/FAQSection', stub);
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
vi.mock('@/components/seo/JsonLd', () => ({ OrganizationSchema: () => null, SoftwareApplicationSchema: () => null, FAQPageSchema: () => null }));
vi.mock('@/components/onboarding/PricingSection', () => ({
  default: ({ onSelectPlan }: { onSelectPlan: (p?: string, b?: string) => void }) => (
    <button onClick={() => onSelectPlan('team', 'yearly')}>pick-team</button>
  ),
}));

import OnboardingPage from '@/pages/OnboardingPage';

let current = { pathname: '', search: '' };
const Loc = () => { current = useLocation(); return null; };
const renderPage = (url = '/') => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes><Route path="/" element={<OnboardingPage />} /><Route path="*" element={null} /></Routes>
    <Loc />
  </MemoryRouter>,
);

describe('homepage leads to the registration page', () => {
  beforeEach(() => { current = { pathname: '', search: '' }; });

  it.each([['hero', /^(Start nu|hero.ctaPrimary|Start now|Commencer maintenant)$/i], ['footer', /Start uw registratie|footer.registerNow|Start your registration|Démarrez votre inscription/i]])('%s CTA opens it without a plan and keeps campaign parameters', (_n, label) => {
    renderPage('/?gclid=abc&utm_source=google');
    fireEvent.click(screen.getByRole('button', { name: label as RegExp }));
    expect(current.pathname).toBe('/registreren');
    expect(current.search).toBe('?gclid=abc&utm_source=google');
  });

  it('pricing card passes plan and billing', () => {
    renderPage('/?gclid=abc');
    fireEvent.click(screen.getByText('pick-team'));
    expect(current.pathname).toBe('/registreren');
    expect(current.search).toBe('?gclid=abc&plan=team&billing=yearly');
  });

  it.each(['/#registration', '/?plan=team&billing=monthly&gclid=abc'])('redirects the old link %s', (url) => {
    renderPage(url);
    expect(current.pathname).toBe('/registreren');
    expect(current.search).toBe(url.startsWith('/?') ? url.slice(1) : '');
  });

  it('plain homepage visit stays on the homepage', () => {
    renderPage('/');
    expect(current.pathname).toBe('/');
  });
});
