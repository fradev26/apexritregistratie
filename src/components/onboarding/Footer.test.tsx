import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CHIRON_LINKS } from '@/config/chironLinks';
import Footer from './Footer';

vi.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));

describe('Footer', () => {
  it('always renders real links to every Chiron page, so search engines can find them', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    for (const { to, label } of CHIRON_LINKS) {
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', to);
    }
  });
});
