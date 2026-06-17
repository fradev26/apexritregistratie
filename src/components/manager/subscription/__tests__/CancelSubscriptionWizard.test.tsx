import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event';
import { CancelSubscriptionWizard } from '../CancelSubscriptionWizard';

const setupUser = () =>
  userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });

// --- Mocks ---------------------------------------------------------------

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: string | Record<string, unknown>, opts?: Record<string, unknown>) => {
      // Support i18next signature: t(key, defaultValueOrOptions, options)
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// --- Helpers -------------------------------------------------------------

const baseProps: {
  open: boolean;
  onOpenChange: ReturnType<typeof vi.fn>;
  companyId: string;
  onCancelled: ReturnType<typeof vi.fn>;
  isDevMode?: boolean;
} = {
  open: true,
  onOpenChange: vi.fn(),
  companyId: 'company-1',
  onCancelled: vi.fn(),
};

const renderWizard = (overrides: Partial<typeof baseProps> = {}) =>
  render(<CancelSubscriptionWizard {...baseProps} {...overrides} />);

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
      const { container } = renderWizard();
      const dots = document.body.querySelectorAll('span.h-1\\.5.w-6');
      expect(dots).toHaveLength(4);
      expect(dots[0].className).toContain('bg-primary');
      expect(dots[1].className).toContain('bg-muted');
      expect(dots[2].className).toContain('bg-muted');
      expect(dots[3].className).toContain('bg-muted');
    });

    it('advances dots when navigating forward', async () => {
      const user = setupUser();
      const { container } = renderWizard();

      // Step 1: must pick a reason before "Verder" is enabled
      await user.click(screen.getByLabelText('Te duur'));
      await user.click(screen.getByRole('button', { name: /Verder/ }));

      expect(screen.getByText('Stap 2 van 4')).toBeInTheDocument();
      const dots = document.body.querySelectorAll('span.h-1\\.5.w-6');
      expect(dots[0].className).toContain('bg-primary');
      expect(dots[1].className).toContain('bg-primary');
      expect(dots[2].className).toContain('bg-muted');
    });
  });

  describe('disabled buttons', () => {
    it('disables "Verder" on step 1 until a reason is selected', async () => {
      const user = setupUser();
      renderWizard();
      const next = screen.getByRole('button', { name: /Verder/ });
      expect(next).toBeDisabled();

      await user.click(screen.getByLabelText('Technische problemen'));
      expect(next).toBeEnabled();
    });

    it('disables the final destructive confirm during the 3-second countdown', async () => {
      vi.useFakeTimers();
      try {
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, pointerEventsCheck: PointerEventsCheckLevel.Never });
        renderWizard();

        await user.click(screen.getByLabelText('Andere reden'));
        await user.click(screen.getByRole('button', { name: /Verder/ }));
        await user.click(screen.getByRole('button', { name: /Verder/ }));
        // Step 3 → skip retention offer
        await user.click(screen.getByRole('button', { name: /Nee bedankt/ }));

        const confirm = screen.getByRole('button', { name: /definitief annuleren \(3\)/i });
        expect(confirm).toBeDisabled();

        vi.advanceTimersByTime(3000);

        const enabled = await screen.findByRole('button', { name: /^Ja, definitief annuleren$/ });
        expect(enabled).toBeEnabled();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('warnings on step 4', () => {
    const goToStep4 = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(screen.getByLabelText('Te duur'));
      await user.click(screen.getByRole('button', { name: /Verder/ }));
      await user.click(screen.getByRole('button', { name: /Verder/ }));
      await user.click(screen.getByRole('button', { name: /Nee bedankt/ }));
    };

    it('renders all five warning bullets with the correct (non-contradictory) copy', async () => {
      const user = setupUser();
      renderWizard();
      await goToStep4(user);

      expect(
        screen.getByText(/Je behoudt toegang tot het einde van de huidige facturatieperiode/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Daarna stopt de ritregistratie/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/12 maanden bewaard voor Chiron-compliance/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Je kan op elk moment terugkomen/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Reeds gefactureerde periodes worden niet terugbetaald/),
      ).toBeInTheDocument();

      // Regression guard: old contradictory copy must not be present
      expect(screen.queryByText(/stopt onmiddellijk/)).not.toBeInTheDocument();
    });

    it('shows the recorded reason summary', async () => {
      const user = setupUser();
      renderWizard();
      await goToStep4(user);

      expect(screen.getByText(/Reden die wordt vastgelegd/)).toBeInTheDocument();
      expect(screen.getByText('Te duur')).toBeInTheDocument();
    });

    it('shows "Stap 4 van 4" and the destructive title', async () => {
      const user = setupUser();
      renderWizard();
      await goToStep4(user);

      expect(screen.getByText('Stap 4 van 4')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Definitief annuleren?' })).toBeInTheDocument();
    });
  });

  describe('retention offers (step 3)', () => {
    it('shows the pause offer for "Te weinig ritten"', async () => {
      const user = setupUser();
      renderWizard();

      await user.click(screen.getByLabelText('Te weinig ritten'));
      await user.click(screen.getByRole('button', { name: /Verder/ }));
      await user.click(screen.getByRole('button', { name: /Verder/ }));

      expect(screen.getByText(/Abonnement tijdelijk pauzeren/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Ja, pauzeer mijn abonnement/ })).toBeInTheDocument();
    });

    it('shows the 50% annual offer + downgrade for "Te duur"', async () => {
      const user = setupUser();
      renderWizard();

      await user.click(screen.getByLabelText('Te duur'));
      await user.click(screen.getByRole('button', { name: /Verder/ }));
      await user.click(screen.getByRole('button', { name: /Verder/ }));

      expect(screen.getByText(/Jaarabonnement met 50% korting/)).toBeInTheDocument();
      expect(screen.getByText(/Overstappen naar een kleiner plan/)).toBeInTheDocument();
    });

    it('calls pause_my_subscription RPC when accepting the pause offer', async () => {
      rpcMock.mockResolvedValueOnce({
        data: { ok: true, resume_at: '2026-09-17T00:00:00Z' },
        error: null,
      });
      rpcMock.mockResolvedValueOnce({ data: null, error: null }); // apply_retention_offer

      const onCancelled = vi.fn();
      const onOpenChange = vi.fn();
      const user = setupUser();
      renderWizard({ onCancelled, onOpenChange });

      await user.click(screen.getByLabelText('Te weinig ritten'));
      await user.click(screen.getByRole('button', { name: /Verder/ }));
      await user.click(screen.getByRole('button', { name: /Verder/ }));
      await user.click(screen.getByRole('button', { name: /Ja, pauzeer mijn abonnement/ }));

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
    it('does not call any supabase RPC when cancelling in dev mode', async () => {
      vi.useFakeTimers();
      try {
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, pointerEventsCheck: PointerEventsCheckLevel.Never });
        const onCancelled = vi.fn();
        renderWizard({ isDevMode: true, onCancelled });

        await user.click(screen.getByLabelText('Andere reden'));
        await user.click(screen.getByRole('button', { name: /Verder/ }));
        await user.click(screen.getByRole('button', { name: /Verder/ }));
        await user.click(screen.getByRole('button', { name: /Nee bedankt/ }));

        vi.advanceTimersByTime(3000);
        const confirm = await screen.findByRole('button', { name: /^Ja, definitief annuleren$/ });
        await user.click(confirm);

        expect(rpcMock).not.toHaveBeenCalled();
        expect(insertMock).not.toHaveBeenCalled();
        expect(onCancelled).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('back navigation', () => {
    it('shows a Terug button from step 2 onwards', async () => {
      const user = setupUser();
      renderWizard();

      expect(screen.queryByRole('button', { name: /Terug/ })).not.toBeInTheDocument();

      await user.click(screen.getByLabelText('Te duur'));
      await user.click(screen.getByRole('button', { name: /Verder/ }));

      const back = screen.getByRole('button', { name: /Terug/ });
      expect(back).toBeInTheDocument();

      await user.click(back);
      expect(screen.getByText('Stap 1 van 4')).toBeInTheDocument();
    });
  });

  describe('keep subscription escape hatch', () => {
    it('closes the dialog without any RPC call', async () => {
      const onOpenChange = vi.fn();
      const user = setupUser();
      renderWizard({ onOpenChange });

      await user.click(screen.getByRole('button', { name: 'Behoud mijn abonnement' }));

      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(rpcMock).not.toHaveBeenCalled();
    });
  });

  it('uses the dialog title from props/state correctly', () => {
    renderWizard();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Abonnement annuleren')).toBeInTheDocument();
  });
});
