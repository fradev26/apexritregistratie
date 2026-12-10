import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { CheckCircle2, Sparkles, Rocket, PauseCircle, XCircle } from 'lucide-react';
import { useLifecycleState, type UserFacingState } from '@/hooks/useLifecycleState';
import { HelpHint } from '@/components/help/HelpHint';

interface Props {
  companyId: string;
}

const CONFIG: Record<
  UserFacingState,
  { icon: typeof CheckCircle2; className: string; labelKey: string; fallback: string }
> = {
  onboarding: {
    icon: Sparkles,
    className: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30',
    labelKey: 'manager.statusBadge.onboarding',
    fallback: 'Setup bezig',
  },
  ready_to_activate: {
    icon: Rocket,
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
    labelKey: 'manager.statusBadge.readyToActivate',
    fallback: 'Klaar om live te gaan',
  },
  active: {
    icon: CheckCircle2,
    className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    labelKey: 'manager.statusBadge.active',
    fallback: 'Abonnement actief',
  },
  paused: {
    icon: PauseCircle,
    className: 'bg-muted text-muted-foreground border-muted-foreground/30',
    labelKey: 'manager.statusBadge.paused',
    fallback: 'Gepauzeerd',
  },
  cancelled: {
    icon: XCircle,
    className: 'bg-destructive/10 text-destructive border-destructive/30',
    labelKey: 'manager.statusBadge.cancelled',
    fallback: 'Opgezegd',
  },
};

function fmtDate(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString('nl-BE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return null;
  }
}

function fmtEuro(n: number | null): string | null {
  if (n == null) return null;
  return new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(n);
}

/**
 * Sprint 3.6 fase 3 (D2) — altijd-zichtbare statusbadge in de header.
 * Sprint 4 — uitgebreid met tooltip die de volgende factuur + bedrag toont
 * zodat een gebruiker nooit hoeft te raden wat zijn abonnement doet.
 */
export function LifecycleStatusBadge({ companyId }: Props) {
  const { t } = useTranslation();
  const snap = useLifecycleState(companyId);

  if (snap.isLoading) return null;

  const cfg = CONFIG[snap.userFacingState];
  const Icon = cfg.icon;

  // Tooltip body
  const lines: string[] = [];
  if (snap.userFacingState === 'active') {
    const nextDate = fmtDate(snap.currentPeriodEnd);
    const mrr = fmtEuro(snap.billingMrr);
    const incl = snap.billingMrr != null ? fmtEuro(Number((snap.billingMrr * 1.21).toFixed(2))) : null;
    if (snap.billingPlanName) {
      lines.push(`${snap.billingPlanName}${snap.billingVehicleCount ? ` · ${snap.billingVehicleCount} voertuigen` : ''}`);
    }
    if (mrr) lines.push(`${mrr}/maand excl. BTW${incl ? ` (${incl} incl.)` : ''}`);
    if (nextDate) lines.push(`Volgende factuur: ${nextDate}`);
  } else if (snap.userFacingState === 'paused' || snap.userFacingState === 'cancelled') {
    const until = fmtDate(snap.currentPeriodEnd);
    lines.push(snap.userFacingState === 'paused' ? 'Facturatie gepauzeerd.' : 'Abonnement opgezegd.');
    if (until) lines.push(`Toegang tot: ${until}`);
  } else if (snap.userFacingState === 'ready_to_activate') {
    lines.push('Testfase geslaagd. Sla productie-credentials op om je abonnement te starten.');
  } else {
    lines.push('Setup nog niet afgerond. Je abonnement en facturatie zie je onder Abonnement.');
  }

  const helpContent: Record<UserFacingState, { title: string; body: string; href: string }> = {
    onboarding: {
      title: 'Setup bezig',
      body: 'Rond je Chiron-koppeling af om live te gaan. Je abonnement en facturatie zie je onder Abonnement.',
      href: '/blog/api-integratie',
    },
    ready_to_activate: {
      title: 'Klaar om live te gaan',
      body: 'Je testfase is geslaagd. Sla productie-credentials op om je abonnement te starten.',
      href: '/blog/api-integratie',
    },
    active: {
      title: 'Abonnement actief',
      body: 'Je Chiron-koppeling is live en je facturatie loopt. Bekijk je volgende factuur in je instellingen.',
      href: '/blog/chiron-wetgeving',
    },
    paused: {
      title: 'Abonnement gepauzeerd',
      body: 'Je facturatie staat tijdelijk stil. Hervat in je instellingen om opnieuw ritten te registreren.',
      href: '/blog/api-integratie',
    },
    cancelled: {
      title: 'Abonnement opgezegd',
      body: 'Je behoudt toegang tot het einde van de lopende periode. Daarna stopt de ritregistratie.',
      href: '/blog/api-integratie',
    },
  };
  const help = helpContent[snap.userFacingState];

  return (
    <TooltipProvider delayDuration={150}>
      <div className="inline-flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className={`gap-1 cursor-help ${cfg.className}`}>
              <Icon className="h-3 w-3" />
              <span className="text-xs font-medium">{t(cfg.labelKey, cfg.fallback)}</span>
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs text-xs leading-relaxed">
            {lines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </TooltipContent>
        </Tooltip>
        <HelpHint
          topic={`lifecycle.badge.${snap.userFacingState}`}
          title={help.title}
          learnMoreHref={help.href}
        >
          {help.body}
        </HelpHint>
      </div>
    </TooltipProvider>
  );
}
