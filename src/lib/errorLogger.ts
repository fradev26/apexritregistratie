import { supabase } from '@/integrations/supabase/client';

interface ErrorLogEntry {
  error_message: string;
  error_stack?: string;
  component_stack?: string;
  page_url?: string;
  severity?: 'error' | 'warning' | 'critical';
}

let currentUserMeta: { userId?: string; companyId?: string; role?: string } = {};

export function setErrorLoggerUserContext(userId?: string, companyId?: string, role?: string) {
  currentUserMeta = { userId, companyId, role };
}

export async function logClientError(entry: ErrorLogEntry) {
  try {
    const payload: Record<string, unknown> = {
      error_message: entry.error_message.slice(0, 2000),
      error_stack: entry.error_stack?.slice(0, 5000) || null,
      component_stack: entry.component_stack?.slice(0, 3000) || null,
      page_url: entry.page_url || window.location.href,
      user_agent: navigator.userAgent.slice(0, 500),
      severity: entry.severity || 'error',
      user_id: currentUserMeta.userId || null,
      company_id: currentUserMeta.companyId || null,
      user_role: currentUserMeta.role || null,
    };

    await supabase.from('client_error_logs' as any).insert(payload);
  } catch {
    // Silently fail — we don't want error logging to cause more errors
  }
}

// Global unhandled error listener
export function initGlobalErrorLogging() {
  window.addEventListener('error', (event) => {
    logClientError({
      error_message: event.message || 'Unknown error',
      error_stack: event.error?.stack,
      severity: 'error',
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const message = event.reason instanceof Error 
      ? event.reason.message 
      : String(event.reason);
    const stack = event.reason instanceof Error ? event.reason.stack : undefined;
    
    logClientError({
      error_message: `Unhandled Promise Rejection: ${message}`,
      error_stack: stack,
      severity: 'error',
    });
  });
}
