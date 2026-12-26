import { randomInt } from "node:crypto";
import { z } from "zod";
import { isRegional, LANGUAGES } from "@/lib/engine/languages";
import { buyerOpening, createSale, GOODS, saleView, type GoodId } from "@/lib/engine/seller";
import { hasKey } from "@/lib/sarvam/client";
import { transcribe } from "@/lib/sarvam/stt";
import { toEnglish } from "@/lib/sarvam/translate";
import { fail, limited, sarvamFailure } from "@/lib/server/http";
import { plain, takeSale, type Sale } from "@/lib/server/sale";
import { SESSION_TTL, SPEECH_TTL, type SpeechTicket } from "@/lib/server/session";
import { open, seal } from "@/lib/server/token";

export const maxDuration = 30;
const MAX_AUDIO = 2 * 1024 * 1024;
const setup = z.object({ good: z.enum(Object.keys(GOODS) as [GoodId, ...GoodId[]]), lang: z.enum(LANGUAGES) });

const answer = (sale: Sale, reply: { text: string; lang: Sale["lang"] }, extra: object = {}) => {
  const ticket: SpeechTicket = { text: reply.text, keeper: "buyer", lang: reply.lang };
  return Response.json({ heard: true, token: seal("sale", sale, SESSION_TTL), speech: seal("speech", ticket, SPEECH_TTL), reply: reply.text, view: saleView(sale.state), ...extra });
};

/** "You be the shopkeeper": `setup` starts a sale, `token` with `audio` or `text` takes a turn. */
export async function POST(req: Request) {
  if (limited(req, "sell", 40, 500)) return fail("rate_limited");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO + 64 * 1024) return fail("too_large");
  const form = await req.formData().catch(() => null);
  if (!form) return fail("bad_request");

  const start = form.get("setup");
  if (typeof start === "string") {
    let raw: unknown = null;
    try { raw = JSON.parse(start); } catch { /* handled below */ }
    const p = setup.safeParse(raw);
    if (!p.success) return fail("bad_request");
    const state = createSale(p.data.good, () => randomInt(0, 1_000_000) / 1_000_000);
    const reply = await plain(buyerOpening(state.offer, p.data.lang), p.data.lang);
    return answer({ state, lang: p.data.lang, prices: [state.asking], recent: [{ who: "buyer", text: reply.text }] }, reply);
  }

  const token = form.get("token");
  const sale = typeof token === "string" ? open<Sale>("sale", token) : null;
  if (!sale) return fail("expired");
  if (sale.state.status !== "open") return fail("bad_request");
  const audio = form.get("audio"), typed = form.get("text");
  let text: string;
  let english: string | null = null;
  if (audio instanceof Blob) {
    if (audio.size > MAX_AUDIO) return fail("too_large");
    if (!hasKey()) return fail("not_configured");
    try { ({ text, english } = await transcribe(audio, sale.lang, GOODS[sale.state.good].name)); } catch (e) { return fail(sarvamFailure("stt", e)); }
    if (!text) return Response.json({ heard: false });
  } else if (typeof typed === "string" && typed.trim()) {
    text = typed.trim().slice(0, 300);
    if (isRegional(sale.lang)) english = await toEnglish(text, sale.lang).catch((e) => { sarvamFailure("translate", e); return null; });
  } else return fail("bad_request");

  text = text.slice(0, 300);
  const { next, reply, claimed, asks } = await takeSale(sale, text, english?.slice(0, 300) || null);
  return answer(next, reply, { transcript: text, claimed, asks });
}
