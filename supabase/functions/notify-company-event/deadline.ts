// Match billing_gate_status's minimum for the proposed notice timestamp.
export function noticeDeadline(sentAt: string, override: string | null): string {
  const minimum = new Date(sentAt).getTime() + 14 * 86400000;
  return new Date(Math.max(minimum, override ? new Date(override).getTime() : minimum)).toISOString();
}