import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { CancelSubscriptionWizard } from '../CancelSubscriptionWizard';

// --- Mocks ---------------------------------------------------------------

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (
      _key: string,
      fallback?: string | Record<string, unknown>,
      opts?: Record<string, unknown>,
    ) => {
      let template: string;
      let vars: Record<string, unknown> | undefined;
      if (typeof fallback === 'string') {
        template = fallback;
        vars = opts;
      } else {
        template = _key;
        vars = fallback as Record<string, unknown> | undefined;
      }
      if (!vars) return template;
      return template.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars?.[k] ?? ''));
    },
  }),
}));

const rpcMock = vi.fn();
const invokeMock = vi.fn();
const insertMock = vi.fn().mockResolvedValue({ data: null, error: null });

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    functions: { invoke: (...args: unknown[]) => invokeMock(...args) },
    from: () => ({ insert: insertMock }),
  },
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

// --- Helpers -------------------------------------------------------------

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  onCancelled: (endsAt?: string | null) => void;
  isDevMode?: boolean;
  mode?: 'subscription' | 'trial';
}

const renderWizard = (overrides: Partial<Props> = {}) =>
  render(
    <CancelSubscriptionWizard
      open
      onOpenChange={vi.fn()}
      companyId="company-1"
      onCancelled={vi.fn()}
      {...overrides}
    />,
  );

const click = (el: Element) => fireEvent.click(el);
const btn = (name: RegExp | string) => screen.getByRole('button', { name });

const pickReason = (label: string) => click(screen.getByLabelText(label));
const next = () => click(btn(/^Verder/));
const back = () => click(btn(/^Terug/));
const skipOffer = () => click(btn(/Nee bedankt/));

const goToStep = (target: 2 | 3 | 4, reason = 'Te duur') => {
  pickReason(reason);
  next(); // 1 → 2
  if (target === 2) return;
  next(); // 2 → 3
  if (target === 3) return;
  skipOffer(); // 3 → 4
};

beforeEach(() => {
  vi.clearAllMocks();
  rpcMock.mockResolvedValue({ data: null, error: null });
  invokeMock.mockResolvedValue({ data: { ok: true, ends_at: '2026-12-31T10:00:00Z' }, error: null });
});

const confirmFinal = async () => {
  act(() => {
    vi.advanceTimersByTime(3000);
  });
  await act(async () => {
    click(btn(/^Ja, definitief annuleren$/));
  });
};

// --- Tests ---------------------------------------------------------------

describe('CancelSubscriptionWizard', () => {
  describe('step indicator', () => {
    it('shows "Stap 1 van 4" on initial render', () => {
      renderWizard();
      expect(screen.getByText('Stap 1 van 4')).toBeInTheDocument();
    });

    it('renders 4 progress dots and only the first is active', () => {
      renderWizard();
      const dots = document.body.querySelectorAll('span.h-1\\.5.w-6');
      expect(dots).toHaveLength(4);
      expect(dots[0].className).toContain('bg-primary');
      expect(dots[1].className).toContain('bg-muted');
      expect(dots[2].className).toContain('bg-muted');
      expect(dots[3].className).toContain('bg-muted');
    });

    it('advances dots when navigating forward and back', () => {
      renderWizard();
      goToStep(2);
      expect(screen.getByText('Stap 2 van 4')).toBeInTheDocument();

      let dots = document.body.querySelectorAll('span.h-1\\.5.w-6');
      expect(dots[0].className).toContain('bg-primary');
      expect(dots[1].className).toContain('bg-primary');
      expect(dots[2].className).toContain('bg-muted');

      back();
      expect(screen.getByText('Stap 1 van 4')).toBeInTheDocument();
      dots = document.body.querySelectorAll('span.h-1\\.5.w-6');
      expect(dots[1].className).toContain('bg-muted');
    });

    it('reaches "Stap 4 van 4" via the skip-offer link', () => {
      renderWizard();
      goToStep(4);
      expect(screen.getByText('Stap 4 van 4')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Definitief annuleren?' })).toBeInTheDocument();
    });
  });

  describe('disabled buttons', () => {
    it('disables "Verder" on step 1 until a reason is selected', () => {
      renderWizard();
      expect(btn(/^Verder/)).toBeDisabled();
      pickReason('Technische problemen');
      expect(btn(/^Verder/)).toBeEnabled();
    });

    it('disables the final destructive confirm during the 3-second countdown', () => {
      vi.useFakeTimers();
      try {
        renderWizard();
        goToStep(4, 'Andere reden');

        expect(btn(/definitief annuleren \(3\)/i)).toBeDisabled();
        act(() => {
          vi.advanceTimersByTime(1000);
        });
        expect(btn(/definitief annuleren \(2\)/i)).toBeDisabled();
        act(() => {
          vi.advanceTimersByTime(2000);
        });
        expect(btn(/^Ja, definitief annuleren$/)).toBeEnabled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('hides the Terug button on step 1', () => {
      renderWizard();
      expect(screen.queryByRole('button', { name: /Terug/ })).not.toBeInTheDocument();
      pickReason('Te duur');
      next();
      expect(btn(/Terug/)).toBeInTheDocument();
    });
  });

  describe('warnings on step 4', () => {
    it('renders the five non-contradictory warning bullets', () => {
      renderWizard();
      goToStep(4);

      expect(
        screen.getByText(/Je behoudt toegang tot het einde van de huidige facturatieperiode/),
      ).toBeInTheDocument();
      expect(screen.getByText(/Daarna stopt de ritregistratie/)).toBeInTheDocument();
      expect(screen.getByText(/12 maanden bewaard voor Chiron-compliance/)).toBeInTheDocument();
      expect(screen.getByText(/Je kan op elk moment terugkomen/)).toBeInTheDocument();
      expect(
        screen.getByText(/Reeds gefactureerde periodes worden niet terugbetaald/),
      ).toBeInTheDocument();

      // Regression guard: legacy contradictory copy must not return
      expect(screen.queryByText(/stopt onmiddellijk/)).not.toBeInTheDocument();
    });

    it('shows the recorded reason summary', () => {
      renderWizard();
      goToStep(4, 'Te duur');
      expect(screen.getByText(/Reden die wordt vastgelegd/)).toBeInTheDocument();
      // The reason label appears in both step 1 radio + summary; ensure ≥ 1.
      expect(screen.getAllByText('Te duur').length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('help instead of retention offers (step 3)', () => {
    it('offers WhatsApp help for every reason and no discounts, pauses or phone calls', () => {
      renderWizard();
      goToStep(3, 'Te duur');
      const link = screen.getByText('Stuur ons een WhatsApp-bericht').closest('a');
      expect(link?.getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
      expect(screen.queryByText(/50% korting/)).not.toBeInTheDocument();
      expect(screen.queryByText(/pauzeren/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/support-gesprek/)).not.toBeInTheDocument();
    });
  });

  describe('isDevMode', () => {
    it('does not call any supabase RPC when cancelling in dev mode', () => {
      vi.useFakeTimers();
      try {
        const onCancelled = vi.fn();
        renderWizard({ isDevMode: true, onCancelled });

        goToStep(4, 'Andere reden');
        act(() => {
          vi.advanceTimersByTime(3000);
        });
        click(btn(/^Ja, definitief annuleren$/));

        expect(rpcMock).not.toHaveBeenCalled();
        expect(invokeMock).not.toHaveBeenCalled();
        expect(insertMock).not.toHaveBeenCalled();
        expect(onCancelled).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('escape hatch', () => {
    it('"Behoud mijn abonnement" closes the dialog without any RPC call', () => {
      const onOpenChange = vi.fn();
      renderWizard({ onOpenChange });

      click(btn('Behoud mijn abonnement'));

      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(rpcMock).not.toHaveBeenCalled();
    });
  });

  describe('cancelling through the server (Stripe)', () => {
    it('calls cancel-subscription, never the local-only RPC, and confirms the end date', async () => {
      vi.useFakeTimers();
      try {
        const onCancelled = vi.fn();
        const onOpenChange = vi.fn();
        renderWizard({ onCancelled, onOpenChange });
        goToStep(4, 'Te duur');
        await confirmFinal();

        expect(invokeMock).toHaveBeenCalledWith('cancel-subscription', {
          body: { company_id: 'company-1', reason: 'too_expensive' },
        });
        expect(rpcMock).not.toHaveBeenCalled();
        expect(toastSuccess).toHaveBeenCalledWith(expect.stringContaining('31 december 2026'));
        expect(toastError).not.toHaveBeenCalled();
        expect(onCancelled).toHaveBeenCalledWith('2026-12-31T10:00:00Z');
        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(insertMock).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('never claims success when the server refuses (ok:false)', async () => {
      vi.useFakeTimers();
      try {
        invokeMock.mockResolvedValueOnce({ data: { ok: false, reason: 'not_cancellable' }, error: null });
        const onCancelled = vi.fn();
        const onOpenChange = vi.fn();
        renderWizard({ onCancelled, onOpenChange });
        goToStep(4, 'Andere reden');
        await confirmFinal();

        expect(toastSuccess).not.toHaveBeenCalled();
        expect(toastError).toHaveBeenCalledWith(expect.stringContaining('niet gelukt'));
        expect(onCancelled).not.toHaveBeenCalled();
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(insertMock).not.toHaveBeenCalled();
        expect(btn(/^Ja, definitief annuleren$/)).toBeEnabled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('explains an unpaid invoice when the function answers with an HTTP error body', async () => {
      vi.useFakeTimers();
      try {
        invokeMock.mockResolvedValueOnce({
          data: null,
          error: { context: { body: JSON.stringify({ ok: false, reason: 'unpaid_invoice' }) } },
        });
        renderWizard();
        goToStep(4, 'Andere reden');
        await confirmFinal();
        expect(toastError).toHaveBeenCalledWith(expect.stringContaining('openstaande factuur'));
        expect(toastSuccess).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('shows an error when the request throws, and lets the user retry', async () => {
      vi.useFakeTimers();
      try {
        invokeMock.mockRejectedValueOnce(new Error('network down'));
        renderWizard();
        goToStep(4, 'Andere reden');
        await confirmFinal();
        expect(toastError).toHaveBeenCalledWith(expect.stringContaining('niet gelukt'));
        expect(btn(/^Ja, definitief annuleren$/)).toBeEnabled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('disables the confirm button while the request is in flight', async () => {
      vi.useFakeTimers();
      try {
        let resolve: (v: unknown) => void = () => {};
        invokeMock.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
        renderWizard();
        goToStep(4, 'Andere reden');
        act(() => {
          vi.advanceTimersByTime(3000);
        });
        fireEvent.click(btn(/^Ja, definitief annuleren$/));
        const inFlight = btn(/^Ja, definitief annuleren$/);
        expect(inFlight).toBeDisabled();
        expect(inFlight.querySelector('svg.animate-spin')).not.toBeNull();
        await act(async () => {
          resolve({ data: { ok: true, ends_at: null }, error: null });
          await Promise.resolve();
        });
        expect(toastSuccess).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('trial mode: titled "Proef stoppen" and promises no charge', async () => {
      vi.useFakeTimers();
      try {
        invokeMock.mockResolvedValueOnce({ data: { ok: true, ends_at: '2026-12-09T13:40:00Z' }, error: null });
        renderWizard({ mode: 'trial' });
        expect(screen.getByRole('heading', { name: 'Proef stoppen' })).toBeInTheDocument();
        goToStep(4, 'Andere reden');
        expect(screen.getByText(/Er wordt niets afgeschreven/)).toBeInTheDocument();
        await confirmFinal();
        expect(toastSuccess).toHaveBeenCalledWith('Uw proef stopt op 9 december 2026. Er wordt niets afgeschreven.');
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('renders inside an accessible dialog', () => {
    renderWizard();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Abonnement annuleren')).toBeInTheDocument();
  });
  describe('layout guard (step 4)', () => {
    it('never scrolls horizontally and lets the button row wrap', () => {
      renderWizard();
      goToStep(4);
      const dialog = screen.getByRole('dialog');
      expect(dialog.className).toContain('overflow-x-hidden');
      expect(dialog.className).toContain('[&>*]:min-w-0');
      const confirm = btn(/definitief annuleren/i);
      expect(confirm.className).toContain('whitespace-normal');
      const footer = confirm.parentElement!.parentElement!;
      expect(footer.className).toContain('flex-col-reverse');
      expect(footer.className).toContain('sm:flex-wrap');
    });
  });
});
