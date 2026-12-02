import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { REGISTRATION_PATH } from '@/config/signupLinks';

// Guards the paid-traffic path: every "start / register" call to action must open the
// registration form, not the top of the homepage (13,000 px above the form) or the
// non-existent "#register" anchor.
const root = path.resolve(__dirname, '../..');
const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : files(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
const sources = files(root).map((f) => ({ f: path.relative(root, f), s: fs.readFileSync(f, 'utf8') }));

describe('signup links', () => {
  it('points at the hash the homepage scrolls to', () => {
    expect(REGISTRATION_PATH).toBe('/#registration');
    const onboarding = fs.readFileSync(path.join(root, 'pages/OnboardingPage.tsx'), 'utf8');
    expect(onboarding).toContain("location.hash === '#registration'");
  });

  it('never links to the non-existent #register anchor', () => {
    const bad = sources.filter(({ s }) => /["'(]\/?#register["')]/.test(s)).map(({ f }) => f);
    expect(bad).toEqual([]);
  });

  it('never sends a start/register call to action to the bare homepage', () => {
    const cta = /<Link to="\/"[^>]*>\s*(?:\{t\(['"][^'"]*(?:register|startNow|startFree|cta)[^'"]*['"]\)\}|[^<{]*(?:gratis|Registreer|Registratie|Start)[^<{]*)/i;
    const bad = sources.filter(({ s }) => cta.test(s)).map(({ f }) => f);
    expect(bad).toEqual([]);
  });

  it('lets landing-page hero buttons go straight to the form', () => {
    const bad = sources
      .filter(({ f, s }) => f.startsWith('pages/') && !f.endsWith('OnboardingPage.tsx') && /const scrollToForm = \(\) => \{\s*formRef/.test(s))
      .map(({ f }) => f);
    expect(bad).toEqual([]);
  });
});
