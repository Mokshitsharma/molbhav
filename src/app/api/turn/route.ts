import { publicView } from "@/lib/engine/engine";
import { isRegional } from "@/lib/engine/languages";
import { hasKey } from "@/lib/sarvam/client";
import { transcribe } from "@/lib/sarvam/stt";
import { toEnglish } from "@/lib/sarvam/translate";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { SESSION_TTL, SPEECH_TTL, type Session, type SpeechTicket } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";
import { takeTurn } from "@/lib/server/turn";

export const maxDuration = 30;

const MAX_AUDIO = 2 * 1024 * 1024;
const MAX_TEXT = 300;

export async function POST(req: Request) {
  if (limited(req, "turn", 40, 500)) return fail("rate_limited");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO + 64 * 1024) return fail("too_large");

  const form = await req.formData().catch(() => null);
  const token = form?.get("token");
  if (!form || typeof token !== "string") return fail("bad_request");
  const session = open<Session>("deal", token);
  if (!session) return fail("expired");
  if (session.deal.status !== "open") return fail("bad_request");

  const ms: Record<"stt" | "intent" | "engine" | "phrase", number | null> = { stt: null, intent: null, engine: null, phrase: null };
  const timed = async <T>(step: keyof typeof ms, run: () => T | Promise<T>): Promise<T> => {
    const t0 = performance.now();
    try {
      return await run();
    } finally {
      ms[step] = Math.round(performance.now() - t0);
    }
  };

  // 1. What did the buyer say?
  let transcript: string;
  let english: string | null = null;
  const audio = form.get("audio");
  const typed = form.get("text");
  if (audio instanceof Blob) {
    if (audio.size > MAX_AUDIO) return fail("too_large");
    if (!hasKey()) return fail("not_configured");
    try {
      ({ text: transcript, english } = await timed("stt", () => transcribe(audio, session.lang, session.deal.item)));
    } catch (e) {
      return fail(sarvamFailure("stt", e));
    }
    if (!transcript) return Response.json({ heard: false, ms });
  } else if (typeof typed === "string" && typed.trim()) {
    transcript = typed.trim();
    if (isRegional(session.lang)) english = await toEnglish(transcript.slice(0, MAX_TEXT), session.lang).catch((e) => { sarvamFailure("translate", e); return null; });
  } else return fail("bad_request");
  transcript = transcript.slice(0, MAX_TEXT);

  english = english?.slice(0, MAX_TEXT) || null;
  // 2. What did they mean, what does the engine decide, and how is it said?
  const { next, decision, reply, debug } = await takeTurn(session, transcript, english, timed);
  const state = next.deal;
  const ticket: SpeechTicket = { text: reply, keeper: state.shopkeeperId, lang: session.lang };
  return Response.json({
    heard: true,
    token: seal("deal", next, SESSION_TTL),
    speech: seal("speech", ticket, SPEECH_TTL),
    transcript,
    reply,
    action: decision.action,
    saidFinal: decision.isFinal,
    view: publicView(state),
    debug,
    ms,
  });
}
