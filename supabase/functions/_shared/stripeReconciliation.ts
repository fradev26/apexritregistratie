// Basil moves period timestamps to subscription items; keep older payloads compatible.
export function periodEnd(sub: { current_period_end?: number; items: { data: { current_period_end?: number }[] } }): number | null {
  if (sub.current_period_end) return sub.current_period_end;
  const ends = sub.items.data.map(i => i.current_period_end).filter((n): n is number => typeof n === 'number');
  return ends.length ? Math.min(...ends) : null;
}

export function invoiceSubscriptionId(invoice: { subscription?: unknown; parent?: { subscription_details?: { subscription?: unknown } | null } | null }): string | null {
  const value = invoice.parent?.subscription_details?.subscription ?? invoice.subscription;
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'string') return value.id;
  return null;
}

export function selectSubscription<T extends { status: string; created: number }>(subscriptions: T[]): T | undefined {
  const eligible = ['active', 'trialing', 'past_due', 'unpaid'];
  return [...subscriptions].sort((a, b) => Number(eligible.includes(b.status)) - Number(eligible.includes(a.status)) || b.created - a.created)[0];
}