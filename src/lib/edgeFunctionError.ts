import { FunctionsHttpError } from "@supabase/supabase-js";

export interface EdgeFunctionErrorInfo { message?: string; code?: string; status?: number }

/** Server error values that are codes, not customer-facing text. */
const TECHNICAL_CODES = new Set(["plan_unavailable", "registration_failed"]);

function isHttpError(error: unknown): error is FunctionsHttpError {
  return error instanceof FunctionsHttpError
    || (typeof error === "object" && error !== null && (error as { name?: string }).name === "FunctionsHttpError");
}

/** Reads the JSON body of a non-2xx edge function response; network/relay errors yield {}. */
export async function readEdgeFunctionError(error: unknown): Promise<EdgeFunctionErrorInfo> {
  if (!isHttpError(error)) return {};
  const ctx = (error as { context?: unknown }).context as Response | undefined;
  if (!ctx || typeof (ctx as Response).json !== "function") return {};
  const status = typeof ctx.status === "number" ? ctx.status : undefined;
  try {
    const source = typeof ctx.clone === "function" ? ctx.clone() : ctx;
    const body = await source.json();
    if (!body || typeof body !== "object") return { status };
    const raw = typeof body.error === "string" ? body.error.trim() : undefined;
    const code = typeof body.code === "string" ? body.code
      : raw && TECHNICAL_CODES.has(raw) ? raw : undefined;
    const message = raw && !TECHNICAL_CODES.has(raw) ? raw : undefined;
    return { message, code, status };
  } catch {
    return { status };
  }
}

/** Customer-facing registration error text, falling back to the translated generic message. */
export function registrationErrorText(info: EdgeFunctionErrorInfo, t: (k: string) => string): string {
  if (info.code === "plan_unavailable") return t("errors.registration.planUnavailable");
  if (info.code === "weak_password") return t("errors.registration.weakPassword");
  if (info.code === "registration_blocked") return t("errors.registration.blocked");
  if (info.message) return info.message;
  return t("errors.generic");
}
