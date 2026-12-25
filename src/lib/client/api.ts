import type { Hint } from "@/lib/engine/coach";
import type { PublicView } from "@/lib/engine/engine";
import type { Language } from "@/lib/engine/reply";
import type { ShopkeeperId } from "@/lib/engine/types";

export interface Quote { item: string; askingPrice: number; targetPrice: number; shopkeeperId: ShopkeeperId; lang: Language }
export interface SessionReply { token: string; speech: string; reply: string; view: PublicView }
export interface TurnReply extends SessionReply {
  heard: boolean;
  action: string;
  transcript: string;
  saidFinal: boolean;
  debug: { intent: string; tactic: string; intentBy: string; replyBy: string; rejected: string | null; guessed: boolean };
  ms: { stt: number | null; intent: number | null; engine: number | null; phrase: number | null };
}
export interface ReadReply { bluff: number | null; tactic: string | null; hint: Hint; ms: number | null }

export const ERRORS: Record<string, string> = {
  denied: "Microphone is blocked. Allow it in your browser settings, or type below.",
  no_mic: "No microphone found. Type your line below.",
  unsupported: "This browser cannot record. Type your line below.",
  silence: "I didn't hear anything. Tap and speak again, or type below.",
  rate_limited: "Too many turns in a short time. Wait a minute and try again.",
  expired: "This deal has expired. Start a new one.",
  too_large: "That recording is too long. Try a shorter line.",
  no_credits: "Voice credits have run out. Typing still works.",
  not_configured: "Voice is not set up on this server. Typing still works.",
  busy: "The voice service is busy. Try again, or type below.",
  bad_file: "Use a JPG, PNG or PDF of the bill.",
  unreadable: "We could not read that bill. Try a clearer photo, or type the details.",
  network: "The connection dropped. Try again.",
  no_voice: "Voice could not play, so please read the reply.",
};
/** Failures where a recorded demo is more use than trying again. */
export const OUTAGE = new Set(["no_credits", "not_configured", "busy", "upstream", "network"]);
export const errorText = (code: string) => ERRORS[code] ?? "Something went wrong. Try again, or type below.";
export const codeOf = (e: unknown) => (typeof e === "string" ? e : "network");

const TRY_MS = 8_000;

/**
 * A stuck connection is dropped after 8 s and tried once more. Safe to repeat:
 * the same token always gives the same negotiation state.
 */
export async function post<T>(path: string, body: () => BodyInit, signal?: AbortSignal, retry = true): Promise<T> {
  const timeout = AbortSignal.timeout(retry ? TRY_MS : 20_000);
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", body: body(), signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  } catch {
    if (retry && !signal?.aborted) return post(path, body, signal, false);
    throw "network";
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data.error ?? "upstream";
  return data as T;
}

/** Opens a connection while the user is still talking. */
export const warmUp = () => void fetch("/favicon.ico", { cache: "no-store" }).catch(() => {});
