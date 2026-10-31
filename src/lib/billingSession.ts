// Only a dismissal identifier, never an authorization decision. SQL remains authoritative.
export function billingDismissalKey(companyId: string, userId: string, accessToken: string): string | null {
  try {
    const payload = accessToken.split('.')[1];
    if (!payload) return null;
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof decoded.session_id === 'string' ? `apex:billing-dismissed:${userId}:${companyId}:${decoded.session_id}` : null;
  } catch { return null; }
}