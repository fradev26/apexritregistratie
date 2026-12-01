import { beforeEach, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
const pv = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('@/lib/analytics/gtag', () => ({ trackPageView: pv.fn }));
const pub = vi.hoisted(() => ({ value: true }));
vi.mock('@/lib/analytics/conversions', () => ({ isPublicMarketingLocation: () => pub.value }));
import { AdsPageViewTracker } from './AdsPageViewTracker';

let go: (to: string) => void = () => {};
const Nav = () => { go = useNavigate(); return null; };
beforeEach(() => { pv.fn.mockReset(); pub.value = true; });

it('skips the initial page and reports each later route change once', () => {
  render(<MemoryRouter initialEntries={['/']}><AdsPageViewTracker /><Nav /></MemoryRouter>);
  expect(pv.fn).not.toHaveBeenCalled();
  act(() => go('/contact'));
  expect(pv.fn).toHaveBeenCalledTimes(1);
  act(() => go('/contact'));
  expect(pv.fn).toHaveBeenCalledTimes(1);
  act(() => go('/blog/x?ref=1'));
  expect(pv.fn).toHaveBeenCalledTimes(2);
});

it('does not report navigation on app surfaces', () => {
  pub.value = false;
  render(<MemoryRouter initialEntries={['/manager']}><AdsPageViewTracker /><Nav /></MemoryRouter>);
  act(() => go('/manager/rides'));
  expect(pv.fn).not.toHaveBeenCalled();
});
