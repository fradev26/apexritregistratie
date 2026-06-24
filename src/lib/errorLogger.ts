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

  // Intercept fetch to log failed Supabase API calls
  initNetworkErrorLogging();
}

// Supabase network error interceptor
function initNetworkErrorLogging() {
  const originalFetch = window.fetch;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  if (!supabaseUrl) return;

  window.fetch = async function (...args: Parameters<typeof fetch>) {
    const [input, init] = args;
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;

    // Only intercept Supabase calls
    if (!url.startsWith(supabaseUrl)) {
      return originalFetch.apply(window, args);
    }

    try {
      const response = await originalFetch.apply(window, args);

      // Log non-OK responses (skip 4xx auth errors on client_error_logs to avoid loops)
      if (!response.ok && !url.includes('client_error_logs')) {
        const pathSegment = url.replace(supabaseUrl, '');
        const isEdgeFunction = pathSegment.startsWith('/functions/');
        const isRestApi = pathSegment.startsWith('/rest/');

        // Try to read error body (clone so caller can still read it)
        let errorBody = '';
        try {
          const cloned = response.clone();
          const text = await cloned.text();
          errorBody = text.slice(0, 1000);
        } catch { /* ignore */ }

        // Skip expected user-caused errors that are not system issues
        const isAuthEndpoint = pathSegment.startsWith('/auth/v1/token') || pathSegment.startsWith('/auth/v1/signup');
        const isSessionCheckEndpoint = pathSegment.startsWith('/auth/v1/user') || pathSegment.startsWith('/auth/v1/logout');
        const isStripeTestAuthFailure = pathSegment.startsWith('/functions/v1/stripe-test-scenario') && (response.status === 401 || response.status === 403);
        const isStripeTestValidation = pathSegment.startsWith('/functions/v1/stripe-test-scenario') && response.status === 400;
        const isValidationFunction = pathSegment.includes('validate-api-credentials');

        if (response.status === 400 && (isAuthEndpoint || isValidationFunction)) {
          return response;
        }
        if (response.status === 422 && isAuthEndpoint) {
          return response;
        }
        if ((response.status === 401 || response.status === 403) && isSessionCheckEndpoint) {
          return response;
        }
        if (isStripeTestAuthFailure || isStripeTestValidation) {
          return response;
        }

        const apiType = isEdgeFunction ? 'Edge Function' : isRestApi ? 'Database Query' : 'API';
        const method = init?.method || (typeof input !== 'string' && 'method' in (input as Request) ? (input as Request).method : 'GET');

        logClientError({
          error_message: `${apiType} Error: ${method} ${pathSegment.split('?')[0]} → ${response.status} ${response.statusText}`,
          error_stack: errorBody ? `Response body:\n${errorBody}` : undefined,
          severity: response.status >= 500 ? 'critical' : 'warning',
        });
      }

      return response;
    } catch (networkError) {
      // Log network failures (offline, DNS, CORS, etc.) — skip self-logging calls
      if (!url.includes('client_error_logs')) {
        const pathSegment = url.replace(supabaseUrl, '');
        const errorMsg = networkError instanceof Error ? networkError.message : String(networkError);

        logClientError({
          error_message: `Network Error: ${pathSegment.split('?')[0]} → ${errorMsg}`,
          error_stack: networkError instanceof Error ? networkError.stack : undefined,
          severity: 'critical',
        });
      }

      throw networkError;
    }
  };
}
