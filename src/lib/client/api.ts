import type { Hint } from "@/lib/engine/coach";
import type { PublicView } from "@/lib/engine/engine";
import type { Language } from "@/lib/engine/reply";
import type { ShopkeeperId } from "@/lib/engine/types";

export interface Quote { item: string; /** Pieces, when a shop owner buys stock. */ quantity?: number; askingPrice: number; targetPrice: number; shopkeeperId: ShopkeeperId; lang: Language }
export interface SessionReply { token: string; speech: string; reply: string; view: PublicView }
export interface Line { who: "buyer" | "shopkeeper"; text: string; final?: boolean }
/** A "final" the buyer may want to go back to. The token is that turn's, still encrypted. */
export interface Moment { price: number; token: string; lines: Line[] }
export interface TurnReply extends SessionReply {
  heard: boolean;
  action: string;
  transcript: string;
  saidFinal: boolean;
  debug: { intent: string; tactic: string; intentBy: string; replyBy: string; rejected: string | null; guessed: boolean };
  ms: { stt: number | null; intent: number | null; engine: number | null; phrase: number | null };
}
/** What a photo or a spoken sentence told us. The user checks it before using it. */
export interface Filled { item: string | null; quoted: number | null; target: number | null; text?: string }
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
  bad_photo: "We could not open that photo. Try another one, or type the details.",
  nothing_found: "I could not find an item or a price. Try again, or type the details.",
  unreadable: "We could not read that bill. Try a clearer photo, or type the details.",
  network: "The connection dropped. Try again.",
  no_voice: "Voice could not play, so please read the reply.",
};
/** Failures where a recorded demo is more use than trying again. */
export const OUTAGE = new Set(["no_credits", "not_configured", "busy", "upstream", "network"]);
export const errorText = (code: string) => ERRORS[code] ?? "Something went wrong. Try again, or type below.";
export const codeOf = (e: unknown) => (typeof e === "string" ? e : "network");

/** The server answers a turn in under a second, so this long means a dead connection. */
const RESCUE_MS = 2_500;
const GIVE_UP_MS = 20_000;
/** A phone can lose its network for a second or two. If both first tries fail, wait this long before each extra one. */
const WAIT_MS = [800, 2_000, 3_000];

/**
 * When a phone changes network, requests can hang on the old connection. After
 * 2.5 s, or at once if the first try fails, a second try races it. Leaving out
 * credentials makes the browser use a separate connection; the app has no cookies.
 * If the network is gone for a moment, more tries follow after short waits.
 * Safe to repeat: the same token always gives the same negotiation state.
 */
export function request(path: string, init: () => RequestInit, signal?: AbortSignal, rescue = true): Promise<Response> {
  return new Promise((resolve, reject) => {
    const limits = [AbortSignal.timeout(GIVE_UP_MS), ...(signal ? [signal] : [])];
    let running = 0;
    let rescued = !rescue;
    const waits = rescue ? [...WAIT_MS] : [];
    const attempt = (credentials: RequestCredentials) => {
      running++;
      const mine = new AbortController();
      losers.push(mine);
      fetch(path, { ...init(), credentials, signal: AbortSignal.any([mine.signal, ...limits]) }).then(
        (res) => {
          clearTimeout(timer);
          rescued = true;
          losers.forEach((c) => c !== mine && c.abort());
          resolve(res);
        },
        () => {
          running--;
          if (!rescued && !signal?.aborted) second();
          else if (running === 0) {
            clearTimeout(timer);
            const wait = waits.shift();
            if (wait === undefined || limits.some((l) => l.aborted)) reject(new Error("network"));
            else setTimeout(() => attempt("omit"), wait);
          }
        },
      );
    };
    const second = () => {
      clearTimeout(timer);
      if (rescued) return;
      rescued = true;
      attempt("omit");
    };
    const losers: AbortController[] = [];
    const timer = setTimeout(second, RESCUE_MS);
    attempt("same-origin");
  });
}

export async function post<T>(path: string, body: () => BodyInit, signal?: AbortSignal, rescue = true): Promise<T> {
  const res = await request(path, () => ({ method: "POST", body: body() }), signal, rescue).catch(() => { throw "network"; });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data.error ?? "upstream";
  return data as T;
}

/** Opens a connection while the user is still talking. */
export const warmUp = () => void fetch("/favicon.ico", { cache: "no-store" }).catch(() => {});
