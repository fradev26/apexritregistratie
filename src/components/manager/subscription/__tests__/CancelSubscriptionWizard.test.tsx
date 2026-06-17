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
const insertMock = vi.fn().mockResolvedValue({ data: null, error: null });

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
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
  onCancelled: () => void;
  isDevMode?: boolean;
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
});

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

  describe('retention offers (step 3)', () => {
    it('shows the pause offer for "Te weinig ritten"', () => {
      renderWizard();
      goToStep(3, 'Te weinig ritten');
      expect(screen.getByText(/Abonnement tijdelijk pauzeren/)).toBeInTheDocument();
      expect(btn(/Ja, pauzeer mijn abonnement/)).toBeInTheDocument();
    });

    it('shows the 50% annual offer + downgrade for "Te duur"', () => {
      renderWizard();
      goToStep(3, 'Te duur');
      expect(screen.getByText(/Jaarabonnement met 50% korting/)).toBeInTheDocument();
      expect(screen.getByText(/Overstappen naar een kleiner plan/)).toBeInTheDocument();
    });

    it('shows only the support_call offer for "Technische problemen"', () => {
      renderWizard();
      goToStep(3, 'Technische problemen');
      expect(screen.getByText(/Gratis support-gesprek/)).toBeInTheDocument();
      expect(screen.queryByText(/Jaarabonnement met 50% korting/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Abonnement tijdelijk pauzeren/)).not.toBeInTheDocument();
    });

    it('calls pause_my_subscription RPC when accepting the pause offer', async () => {
      rpcMock.mockResolvedValueOnce({
        data: { ok: true, resume_at: '2026-09-17T00:00:00Z' },
        error: null,
      });
      rpcMock.mockResolvedValueOnce({ data: null, error: null }); // apply_retention_offer

      const onCancelled = vi.fn();
      const onOpenChange = vi.fn();
      renderWizard({ onCancelled, onOpenChange });

      goToStep(3, 'Te weinig ritten');
      await act(async () => {
        click(btn(/Ja, pauzeer mijn abonnement/));
      });

      expect(rpcMock).toHaveBeenCalledWith('pause_my_subscription', {
        _company_id: 'company-1',
        _months: 1,
        _reason: 'too_few_rides',
      });
      expect(onCancelled).toHaveBeenCalled();
      expect(onOpenChange).toHaveBeenCalledWith(false);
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

  describe('RPC failure handling', () => {
    it('shows the returned reason and keeps the dialog open when pause RPC returns ok:false', async () => {
      rpcMock.mockResolvedValueOnce({
        data: { ok: false, reason: 'unpaid_invoice' },
        error: null,
      });

      const onCancelled = vi.fn();
      const onOpenChange = vi.fn();
      renderWizard({ onCancelled, onOpenChange });

      goToStep(3, 'Te weinig ritten');
      await act(async () => {
        click(btn(/Ja, pauzeer mijn abonnement/));
      });

      expect(toastError).toHaveBeenCalledWith(
        expect.stringContaining('unpaid_invoice'),
      );
      expect(onCancelled).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
      // Dialog still in DOM, offer still visible → user can retry
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(btn(/Ja, pauzeer mijn abonnement/)).toBeEnabled();
      // apply_retention_offer must NOT be logged on failure
      expect(rpcMock).toHaveBeenCalledTimes(1);
    });

    it('toasts the thrown error when pause RPC throws and lets the user retry', async () => {
      rpcMock.mockRejectedValueOnce(new Error('network down'));

      renderWizard();
      goToStep(3, 'Bedrijf gestopt');
      await act(async () => {
        click(btn(/Ja, pauzeer mijn abonnement/));
      });

      expect(toastError).toHaveBeenCalledWith('network down');
      // Button is re-enabled (submitting cleared in finally)
      expect(btn(/Ja, pauzeer mijn abonnement/)).toBeEnabled();
    });

    it('shows an error and keeps the dialog open when final cancel RPC errors', async () => {
      vi.useFakeTimers();
      try {
        rpcMock.mockResolvedValueOnce({
          data: null,
          error: { message: 'cancel_blocked_unpaid_invoice' },
        });

        const onCancelled = vi.fn();
        const onOpenChange = vi.fn();
        renderWizard({ onCancelled, onOpenChange });

        goToStep(4, 'Andere reden');
        act(() => {
          vi.advanceTimersByTime(3000);
        });

        await act(async () => {
          click(btn(/^Ja, definitief annuleren$/));
        });

        expect(toastError).toHaveBeenCalledWith('cancel_blocked_unpaid_invoice');
        expect(onCancelled).not.toHaveBeenCalled();
        expect(onOpenChange).not.toHaveBeenCalled();
        // Confirm button must be re-enabled so the user can retry
        expect(btn(/^Ja, definitief annuleren$/)).toBeEnabled();
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('disables the confirm button while the cancel RPC is in-flight (loader visible)', async () => {
      vi.useFakeTimers();
      try {
        let resolveRpc: (v: { data: null; error: null }) => void = () => {};
        const pending = new Promise<{ data: null; error: null }>((resolve) => {
          resolveRpc = resolve;
        });
        rpcMock.mockReturnValueOnce(pending);

        renderWizard();
        goToStep(4, 'Andere reden');
        act(() => {
          vi.advanceTimersByTime(3000);
        });

        const confirm = btn(/^Ja, definitief annuleren$/);
        expect(confirm).toBeEnabled();

        // Fire click, but DON'T await — RPC is still pending
        fireEvent.click(confirm);

        const inFlight = btn(/^Ja, definitief annuleren$/);
        expect(inFlight).toBeDisabled();
        // Loader spinner should be rendered next to label
        expect(inFlight.querySelector('svg.animate-spin')).not.toBeNull();

        // Resolve the RPC and let promises settle
        await act(async () => {
          resolveRpc({ data: null, error: null });
          await Promise.resolve();
        });

        expect(toastSuccess).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('retries successfully after a first failing pause attempt', async () => {
      rpcMock
        .mockResolvedValueOnce({ data: { ok: false, reason: 'temporary_error' }, error: null })
        .mockResolvedValueOnce({
          data: { ok: true, resume_at: '2026-09-17T00:00:00Z' },
          error: null,
        })
        .mockResolvedValueOnce({ data: null, error: null }); // apply_retention_offer

      const onCancelled = vi.fn();
      const onOpenChange = vi.fn();
      renderWizard({ onCancelled, onOpenChange });

      goToStep(3, 'Te weinig ritten');

      await act(async () => {
        click(btn(/Ja, pauzeer mijn abonnement/));
      });
      expect(toastError).toHaveBeenCalledTimes(1);
      expect(onCancelled).not.toHaveBeenCalled();

      // Retry
      await act(async () => {
        click(btn(/Ja, pauzeer mijn abonnement/));
      });

      expect(toastSuccess).toHaveBeenCalled();
      expect(onCancelled).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(rpcMock).toHaveBeenCalledTimes(3);
    });
  });

  it('renders inside an accessible dialog', () => {
    renderWizard();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Abonnement annuleren')).toBeInTheDocument();
  });
});
