import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const native = vi.hoisted(() => ({ value: false }));
vi.mock('@/lib/native', () => ({ isNative: () => native.value }));
import WhatsAppButton from './WhatsAppButton';
afterEach(() => { cleanup(); native.value = false; window.history.replaceState({}, '', '/'); });

const show = (path: string) => { window.history.replaceState({}, '', path); render(<MemoryRouter><WhatsAppButton /></MemoryRouter>); };

it('shows a real wa.me link on public pages', () => {
  show('/chiron-taxi-software');
  const link = screen.getByRole('link', { name: 'whatsapp.ariaLabel' });
  expect(link.getAttribute('href')).toBe('https://wa.me/32468355064?text=whatsapp.messages.default');
});
it('is hidden in the app and in the native shell', () => {
  show('/manager');
  expect(screen.queryByRole('link')).toBeNull();
  cleanup(); native.value = true;
  show('/');
  expect(screen.queryByRole('link')).toBeNull();
});
