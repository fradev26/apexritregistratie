import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Sparkles, Rocket, PauseCircle, XCircle } from 'lucide-react';
import { useLifecycleState, type UserFacingState } from '@/hooks/useLifecycleState';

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
    fallback: 'Gratis onboarding',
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

/**
 * Sprint 3.6 fase 3 (D2) — altijd-zichtbare statusbadge in de header.
 * Lost het audit-principe op: "A user should never need to guess their subscription state."
 */
export function LifecycleStatusBadge({ companyId }: Props) {
  const { t } = useTranslation();
  const { userFacingState, isLoading } = useLifecycleState(companyId);

  if (isLoading) return null;

  const cfg = CONFIG[userFacingState];
  const Icon = cfg.icon;

  return (
    <Badge variant="outline" className={`gap-1 ${cfg.className}`}>
      <Icon className="h-3 w-3" />
      <span className="text-xs font-medium">{t(cfg.labelKey, cfg.fallback)}</span>
    </Badge>
  );
}
