import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const { stub } = vi.hoisted(() => ({ stub: () => ({ default: () => null }) }));
vi.mock('@/components/onboarding/Navbar', stub);
vi.mock('@/components/onboarding/TargetAudienceBadge', stub);
vi.mock('@/components/onboarding/InspectionTimeline', stub);
vi.mock('@/components/onboarding/ProblemSection', stub);
vi.mock('@/components/onboarding/SolutionSection', stub);
vi.mock('@/components/onboarding/ChironExplainerSection', stub);
vi.mock('@/components/onboarding/WhatHappensWhenSection', stub);
vi.mock('@/components/onboarding/ResponsibilitySection', stub);
vi.mock('@/components/onboarding/ManagerWorkflowSection', stub);
vi.mock('@/components/onboarding/DriverAppSection', stub);
vi.mock('@/components/onboarding/DispatchSection', stub);
vi.mock('@/components/onboarding/BillingPeppolSection', stub);
vi.mock('@/components/onboarding/AuditLogSection', stub);
vi.mock('@/components/onboarding/StepsSection', stub);
vi.mock('@/components/onboarding/WhyApexSection', stub);
vi.mock('@/components/onboarding/FAQSection', stub);
vi.mock('@/components/onboarding/RegistrationForm', stub);
vi.mock('@/components/WhatsAppButton', stub);
vi.mock('@/hooks/useScrollHighlight', () => ({ useScrollHighlight: () => ({ observe: () => {} }) }));
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
vi.mock('@/components/seo/JsonLd', () => ({ OrganizationSchema: () => null, SoftwareApplicationSchema: () => null, FAQPageSchema: () => null }));
vi.mock('@/components/onboarding/PricingSection', () => ({
  default: ({ onScrollToForm }: { onScrollToForm: (p?: string, b?: string) => void }) => (
    <button onClick={() => onScrollToForm('team', 'monthly')}>pick-team</button>
  ),
}));

import OnboardingPage from '@/pages/OnboardingPage';

let search = '';
const Loc = () => { search = useLocation().search; return null; };
const renderPage = (url = '/') => render(<MemoryRouter initialEntries={[url]}><OnboardingPage /><Loc /></MemoryRouter>);

describe('OnboardingPage scrollToForm', () => {
  const scroll = vi.fn();
  beforeEach(() => { scroll.mockReset(); Element.prototype.scrollIntoView = scroll; search = ''; });

  it.each([['hero', /^(Start nu|hero.ctaPrimary|Start now|Commencer maintenant)$/i], ['footer', /Start uw registratie|footer.registerNow|Start your registration|Démarrez votre inscription/i]])('%s CTA scrolls without error and sets no plan', (_n, label) => {
    renderPage('/?plan=team&billing=monthly');
    scroll.mockReset();
    expect(() => fireEvent.click(screen.getByRole('button', { name: label as RegExp }))).not.toThrow();
    expect(scroll).toHaveBeenCalled();
    expect(search).not.toContain('plan=');
    expect(search).not.toContain('object');
  });

  it('blog CTA anchor /#registration scrolls to the form', () => {
    renderPage('/#registration');
    expect(scroll).toHaveBeenCalled();
  });

  it('plain homepage visit does not scroll', () => {
    renderPage('/');
    expect(scroll).not.toHaveBeenCalled();
  });

  it('pricing card still sets plan and billing', () => {
    renderPage();
    fireEvent.click(screen.getByText('pick-team'));
    expect(search).toContain('plan=team');
    expect(search).toContain('billing=monthly');
    expect(scroll).toHaveBeenCalled();
  });
});
