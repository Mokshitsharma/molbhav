import { z } from "zod";
import { copilotMove, heardPrice, honestLine, type CopilotState } from "@/lib/engine/copilot";
import { MAX_PRICE, MIN_PRICE } from "@/lib/engine/engine";
import { parseAmounts } from "@/lib/engine/numbers";
import { copilotLine } from "@/lib/sarvam/chat";
import { hasKey } from "@/lib/sarvam/client";
import { readSeller, type Reading } from "@/lib/sarvam/prism";
import { transcribe } from "@/lib/sarvam/stt";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { SESSION_TTL, SPEECH_TTL, type SpeechTicket } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

export const maxDuration = 30;
const MAX_AUDIO = 2 * 1024 * 1024;

const setup = z
  .object({ item: z.string().trim().min(1).max(80), quoted: z.number().int().min(MIN_PRICE).max(MAX_PRICE), target: z.number().int().min(1), max: z.number().int().min(1) })
  .refine((s) => s.target <= s.max && s.max <= s.quoted && s.target < s.quoted);

/** The move for the state we are in, worded and ready to say. */
async function advise(s: CopilotState, reading: Reading | null) {
  const move = copilotMove(s);
  let line = move.line;
  if (move.action !== "walk") {
    try {
      const said = await copilotLine(move, s);
      const amounts = parseAmounts(said, { strict: true });
      const ok = said.length > 0 && said.length <= 140 && honestLine(said, move, s.max) && amounts.length > 0 && amounts.every((a) => a.value === move.price);
      if (ok) line = said;
    } catch (e) {
      sarvamFailure("copilot-line", e);
    }
  }
  const next: CopilotState = { ...s, suggested: move.action === "offer" ? move.price : null, openers: s.openers + 1 };
  const ticket: SpeechTicket = { text: line, keeper: "whisper", lang: "hinglish" };
  return {
    token: seal("copilot", next, SESSION_TTL), speech: seal("speech", ticket, SPEECH_TTL),
    move: { ...move, line }, current: s.current, lastOffer: s.lastOffer,
    tactic: reading?.tactic ?? null,
  };
}

export async function POST(req: Request) {
  if (limited(req, "copilot", 20, 200)) return fail("rate_limited");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO + 64 * 1024) return fail("too_large");
  const form = await req.formData().catch(() => null);
  if (!form) return fail("bad_request");

  const start = form.get("setup");
  if (typeof start === "string") {
    let raw: unknown = null;
    try { raw = JSON.parse(start); } catch { /* handled below */ }
    const p = setup.safeParse(raw);
    if (!p.success) return fail("bad_request");
    return Response.json({ state: "ok", ...(await advise({ ...p.data, current: p.data.quoted, lastOffer: null, suggested: null, heard: [], openers: 0 }, null)) });
  }

  const token = form.get("token");
  const s = typeof token === "string" ? open<CopilotState>("copilot", token) : null;
  if (!s) return fail("expired");
  if (form.get("used") === "yes" && s.suggested !== null) s.lastOffer = Math.max(s.lastOffer ?? 0, s.suggested);

  let text = "";
  const audio = form.get("audio");
  const typed = form.get("text");
  if (audio instanceof Blob) {
    if (audio.size > MAX_AUDIO) return fail("too_large");
    if (!hasKey()) return fail("not_configured");
    try {
      text = await transcribe(audio, "hinglish", s.item);
    } catch (e) {
      return fail(sarvamFailure("stt", e));
    }
    if (!text) return Response.json({ state: "silence" });
  } else if (typeof typed === "string") text = typed.trim();
  text = text.slice(0, 300);

  // A price the user confirmed by hand always wins over what was heard.
  const fixed = Number(form.get("price"));
  let price: number | null;
  if (Number.isInteger(fixed) && fixed >= 1 && fixed <= MAX_PRICE) price = fixed;
  else {
    if (!text) return fail("bad_request");
    const heard = heardPrice(text, s);
    if (heard === "unclear") return Response.json({ state: "confirm", heard: text, token: seal("copilot", s, SESSION_TTL) });
    price = heard;
  }
  if (price !== null) s.current = price;
  if (text) s.heard = [...s.heard, text].slice(-4);

  let reading: Reading | null = null;
  // No bluff percentage here: the meter was only tested on this game's shopkeepers.
  if (text) {
    try {
      reading = await readSeller({ setting: "A real shop in India. Prices in rupees.", item: s.item, first_price: s.quoted, price_now: s.current, buyer_last_offer: s.lastOffer, seller_lines: s.heard }, false);
    } catch (e) {
      sarvamFailure("prism", e);
    }
  }
  return Response.json({ state: "ok", heard: text, ...(await advise(s, reading)) });
}
