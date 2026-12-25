import { decide, publicView } from "@/lib/engine/engine";
import { heuristicIntent, understand, type RawIntent } from "@/lib/engine/interpret";
import { recordTurn } from "@/lib/engine/score";
import { inScript, isRegional } from "@/lib/engine/languages";
import { checkReply, templateReply } from "@/lib/engine/reply";
import { phrase, readIntent } from "@/lib/sarvam/chat";
import { hasKey } from "@/lib/sarvam/client";
import { transcribe } from "@/lib/sarvam/stt";
import { toEnglish } from "@/lib/sarvam/translate";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import type { Decision } from "@/lib/engine/types";
import { SESSION_TTL, SPEECH_TTL, type Session, type SpeechTicket } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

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
  const rules = () => heuristicIntent(english ?? transcript);

  // 2. What did they mean? Keyword rules guess at once, so the reply can be
  // worded while the model reads the line. Rules also take over if it fails.
  const recent = [...session.recent, { who: "buyer" as const, text: transcript }].slice(-5);
  const word = (d: Decision) => phrase(d, { ...session, recent }, session.deal.shopkeeperId);
  const guess = decide(session.deal, understand(transcript, english, rules(), session.deal)).decision;
  const early = word(guess);
  early.catch(() => {});
  let raw: RawIntent;
  let intentBy: "model" | "rules" = "model";
  try {
    raw = await timed("intent", () => readIntent(transcript, session));
  } catch (e) {
    sarvamFailure("intent", e);
    raw = rules();
    intentBy = "rules";
  }

  // 3. The engine alone sets the price.
  const move = understand(transcript, english, raw, session.deal);
  const { state, decision } = await timed("engine", () => decide(session.deal, move));

  // 4. The model phrases it; the check rejects any other price.
  const guessed = JSON.stringify(guess) === JSON.stringify(decision);
  let reply = templateReply(decision, session.lang, state.shopkeeperId);
  let replyBy: "model" | "template" = "template";
  let rejected: string | null = null;
  try {
    const said = await timed("phrase", () => (guessed ? early : word(decision)));
    const check = checkReply(said, decision, state.shopkeeperId);
    if (check.ok && !inScript(said, session.lang)) rejected = "wrong_language";
    else if (check.ok) {
      reply = said;
      replyBy = "model";
    } else rejected = check.why;
  } catch (e) {
    sarvamFailure("phrase", e);
    rejected = "model_error";
  }

  const next: Session = { ...session, deal: state, turns: [...session.turns, recordTurn(session.deal, state, move, decision, transcript)], recent: [...recent, { who: "shopkeeper" as const, text: reply }].slice(-6) };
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
    debug: { intent: raw.intent, tactic: raw.tactic, intentBy, replyBy, rejected, guessed },
    ms,
  });
}
