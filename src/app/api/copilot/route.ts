import { z } from "zod";
import { consentLine, copilotMove, heardPrice, honestLine, withoutOneRupee, type CopilotState } from "@/lib/engine/copilot";
import { inScript, isRegional, LANGUAGES, needTranslator, type Language } from "@/lib/engine/languages";
import { MAX_PRICE, MIN_PRICE } from "@/lib/engine/engine";
import { hearingsDiffer } from "@/lib/engine/interpret";
import { parseAmounts } from "@/lib/engine/numbers";
import { copilotLine } from "@/lib/sarvam/chat";
import { hasKey } from "@/lib/sarvam/client";
import { readSeller, type Reading } from "@/lib/sarvam/prism";
import { transcribe } from "@/lib/sarvam/stt";
import { fromEnglish, meaningOf, toEnglish } from "@/lib/sarvam/translate";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { SESSION_TTL, SPEECH_TTL, type SpeechTicket } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

export const maxDuration = 30;
const MAX_AUDIO = 2 * 1024 * 1024;
/** The tip about pressure is extra. Once the line is ready, it waits this long for Prism and no more. */
const TIP_MS = 300;

const setup = z
  .object({ item: z.string().trim().min(1).max(80), quoted: z.number().int().min(MIN_PRICE).max(MAX_PRICE), target: z.number().int().min(1), max: z.number().int().min(1), lang: z.enum(LANGUAGES).default("hinglish"), theirs: z.enum(LANGUAGES).optional() })
  .refine((s) => s.target <= s.max && s.max <= s.quoted && s.target < s.quoted);

/** The move for the state we are in, worded and ready to say. */
async function advise(s: CopilotState) {
  const lang = s.lang ?? "hinglish";
  const theirs = needTranslator(lang, s.theirs) ? s.theirs : null;
  const move = copilotMove(theirs ? { ...s, lang: "en" } : s);
  // Honesty is checked in English first. Only a line that passed is translated.
  const draft: Language = theirs || isRegional(lang) ? "en" : lang;
  let line = move.line;
  let spoken: Language = draft;
  if (move.action !== "walk") {
    try {
      const said = await copilotLine(move, s, draft);
      const amounts = parseAmounts(said, { strict: true });
      const ok = inScript(said, draft) && said.length <= 140 && honestLine(said, move, s.max) && amounts.length > 0 && amounts.every((a) => a.value === move.price);
      if (ok) line = said;
    } catch (e) {
      sarvamFailure("copilot-line", e);
    }
  }
  const into = async (to: Language) => {
    if (to === "en") return line;
    try { return await fromEnglish(line, to); } catch (e) { sarvamFailure("translate", e); return null; }
  };
  /** For the shopkeeper's ears. Null means it could not be translated, and nothing is played. */
  let say: { text: string; lang: Language } | null = null;
  if (theirs) {
    const [mine, other] = await Promise.all([into(lang), into(theirs)]);
    if (other) say = { text: other, lang: theirs };
    line = mine ?? line;
  } else if (isRegional(lang)) {
    const mine = await into(lang);
    if (mine) { line = mine; spoken = lang; }
  }
  const next: CopilotState = { ...s, suggested: move.action === "offer" ? move.price : null, openers: s.openers + 1 };
  const ticket: SpeechTicket = say ? { text: say.text, keeper: "whisper", lang: say.lang } : { text: line, keeper: "whisper", lang: spoken };
  return {
    token: seal("copilot", next, SESSION_TTL), speech: theirs && !say ? null : seal("speech", ticket, SPEECH_TTL),
    say,
    move: { ...move, line }, current: s.current, lastOffer: s.lastOffer,
  };
}

export async function POST(req: Request) {
  if (limited(req, "copilot", 40, 400)) return fail("rate_limited");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO + 64 * 1024) return fail("too_large");
  const form = await req.formData().catch(() => null);
  if (!form) return fail("bad_request");

  const ask = z.enum(LANGUAGES).safeParse(form.get("consent"));
  if (ask.success) {
    const ticket: SpeechTicket = { text: consentLine(ask.data), keeper: "whisper", lang: ask.data };
    return Response.json({ speech: seal("speech", ticket, SPEECH_TTL) });
  }

  const start = form.get("setup");
  if (typeof start === "string") {
    let raw: unknown = null;
    try { raw = JSON.parse(start); } catch { /* handled below */ }
    const p = setup.safeParse(raw);
    if (!p.success) return fail("bad_request");
    return Response.json({ state: "ok", ...(await advise({ ...p.data, current: p.data.quoted, lastOffer: null, suggested: null, heard: [], openers: 0 })), tactic: null });
  }

  const token = form.get("token");
  const s = typeof token === "string" ? open<CopilotState>("copilot", token) : null;
  if (!s) return fail("expired");
  if (form.get("used") === "yes" && s.suggested !== null) s.lastOffer = Math.max(s.lastOffer ?? 0, s.suggested);

  const mine = s.lang ?? "hinglish";
  const translated = needTranslator(mine, s.theirs);
  // Shoppers type in their own language. A clip, or its text sent back to confirm a price, is the shopkeeper's.
  const lang = translated && (form.get("audio") instanceof Blob || form.get("theirs") === "yes") ? s.theirs! : mine;
  let text = "";
  let english: string | null = null;
  const audio = form.get("audio");
  const typed = form.get("text");
  if (audio instanceof Blob) {
    if (audio.size > MAX_AUDIO) return fail("too_large");
    if (!hasKey()) return fail("not_configured");
    try {
      ({ text, english } = await transcribe(audio, lang, s.item));
    } catch (e) {
      return fail(sarvamFailure("stt", e));
    }
    if (!text) return Response.json({ state: "silence" });
  } else if (typeof typed === "string") {
    text = typed.trim();
    if (text && isRegional(lang)) english = await toEnglish(text.slice(0, 300), lang).catch(() => null);
  }
  text = text.slice(0, 300);
  const meaning = lang !== mine && text ? meaningOf(text, english, lang, mine).catch((e) => { sarvamFailure("translate", e); return null; }) : Promise.resolve(null);

  // A price the user confirmed by hand always wins over what was heard.
  const fixed = Number(form.get("price"));
  let price: number | null;
  if (Number.isInteger(fixed) && fixed >= 1 && fixed <= MAX_PRICE) price = fixed;
  else {
    if (!text) return fail("bad_request");
    const heard = english && hearingsDiffer(withoutOneRupee(text), withoutOneRupee(english)) ? "unclear" : heardPrice(english ?? text, s);
    if (heard === "unclear") return Response.json({ state: "confirm", heard: text, meaning: await meaning, token: seal("copilot", s, SESSION_TTL) });
    price = heard;
  }
  if (price !== null) s.current = price;
  if (text) s.heard = [...s.heard, text].slice(-4);

  // No bluff percentage here: the meter was only tested on this game's shopkeepers.
  const reading: Promise<Reading | null> = text
    ? readSeller({ setting: "A real shop in India. Prices in rupees.", item: s.item, first_price: s.quoted, price_now: s.current, buyer_last_offer: s.lastOffer, seller_lines: s.heard }, false).catch((e) => { sarvamFailure("prism", e); return null; })
    : Promise.resolve(null);
  const [advice, means] = await Promise.all([advise(s), meaning]);
  const tip = await Promise.race([reading, new Promise<null>((r) => setTimeout(() => r(null), TIP_MS))]);
  return Response.json({ state: "ok", heard: text, meaning: means, ...advice, tactic: tip?.tactic ?? null });
}
