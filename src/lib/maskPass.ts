/** Fase 6.3 — bestuurderspasnummer gemaskeerd tonen: enkel de laatste 3 tekens zichtbaar. */
export function maskPassNumber(value: string | null | undefined): string {
  const v = (value ?? '').trim();
  if (!v) return '';
  if (v.length <= 3) return '•'.repeat(v.length);
  return '•'.repeat(v.length - 3) + v.slice(-3);
}
