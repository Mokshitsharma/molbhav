import "server-only";
import { SarvamAIError } from "sarvamai";
import { Overloaded } from "./guard";
import { allow, visitor } from "./rate-limit";

export type ErrorCode = "bad_request" | "expired" | "rate_limited" | "too_large" | "no_credits" | "busy" | "not_configured" | "upstream" | "bad_file" | "bad_photo" | "unreadable";

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400, expired: 410, rate_limited: 429, too_large: 413, no_credits: 503, busy: 503, not_configured: 503, upstream: 502, bad_file: 415, bad_photo: 415, unreadable: 422,
};

export function fail(code: ErrorCode): Response {
  return Response.json({ error: code }, { status: STATUS[code] });
}

/** Map a Sarvam failure to a code the page can explain. Never forwards the raw error. */
export function sarvamFailure(where: string, e: unknown): ErrorCode {
  if (e instanceof Overloaded) return "busy";
  const status = e instanceof SarvamAIError ? e.statusCode : undefined;
  console.error(`[sarvam:${where}]`, status ?? "", e instanceof Error ? e.message.slice(0, 300) : "unknown");
  if (status === 402) return "no_credits";
  if (status === 401 || status === 403) return "not_configured";
  if (status === 429 || status === 503) return "busy";
  return "upstream";
}

export function limited(req: Request, bucket: string, perMinute: number, perDay: number): boolean {
  const who = visitor(req);
  return !allow(`${bucket}:m:${who}`, perMinute, 60_000) || !allow(`${bucket}:d:${who}`, perDay, 86_400_000);
}
