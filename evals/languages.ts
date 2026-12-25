/**
 * Nine languages end to end with the live models: a line is spoken by a Bulbul voice, heard by
 * Saaras, understood, decided by the engine and answered. The speech is synthetic and the lines
 * were written by Sarvam 105B from English, so this is not a test with real speakers.
 */
import { writeFileSync } from "node:fs";
import { sarvam } from "@/lib/sarvam/client";
import { phrase, readIntent } from "@/lib/sarvam/chat";
import { transcribe } from "@/lib/sarvam/stt";
import { speak } from "@/lib/sarvam/tts";
import { createDeal, decide } from "@/lib/engine/engine";
import { understand } from "@/lib/engine/interpret";
import { LANGUAGE_NAMES, REGIONAL, type Regional } from "@/lib/engine/languages";
import { checkReply, openingLine } from "@/lib/engine/reply";
import type { Intent } from "@/lib/engine/types";
import type { Session } from "@/lib/server/session";

/** Numbers are spoken as words, because that is how people say them. */
const LINES: { key: string; say: string; intent: Intent[]; offer: number | null }[] = [
  { key: "offer", say: "Give it to me for three thousand five hundred rupees.", intent: ["offer"], offer: 3500 },
  { key: "cash", say: "I will pay cash right now, give it for three thousand two hundred.", intent: ["offer"], offer: 3200 },
  { key: "costly", say: "This is too expensive, please reduce the price a little.", intent: ["ask_discount"], offer: null },
  { key: "warranty", say: "Does it come with a warranty?", intent: ["question"], offer: null },
  { key: "leave", say: "No, leave it, I don't want it. I am going.", intent: ["leave"], offer: null },
  { key: "accept", say: "Okay, done, pack it.", intent: ["accept"], offer: null },
];

let next = 0;
async function slot() { // stay near 60 chat requests a minute
  const at = Math.max(Date.now(), next);
  next = at + 550;
  await new Promise((r) => setTimeout(r, at - Date.now()));
}
async function write(lang: Regional): Promise<Record<string, string>> {
  await slot();
  const res = await sarvam().chat.completionsV2({
    model: "sarvam-105b-conversations", stream: false, temperature: 0.3, max_tokens: 1500,
    messages: [
      { role: "system", content: `Write what a customer in a local market would say in natural spoken ${LANGUAGE_NAMES[lang].name}, in its own script. Write all numbers as ${LANGUAGE_NAMES[lang].name} words, never digits. Return JSON with the same keys.` },
      { role: "user", content: JSON.stringify(Object.fromEntries(LINES.map((l) => [l.key, l.say]))) },
    ],
    response_format: { type: "json_schema", json_schema: { name: "lines", strict: true, schema: { type: "object", additionalProperties: false, required: LINES.map((l) => l.key), properties: Object.fromEntries(LINES.map((l) => [l.key, { type: "string" }])) } } },
  }, { timeoutInSeconds: 40, maxRetries: 2 });
  return JSON.parse(res.choices[0]?.message?.content ?? "{}");
}

async function main() {
  const rows = await Promise.all(REGIONAL.map(async (lang) => {
    const lines = await write(lang);
    const out: Record<string, unknown>[] = [];
    for (const l of LINES) {
      const row: Record<string, unknown> = { lang, key: l.key, said: lines[l.key] };
      out.push(row);
      try {
        const deal = createDeal({ shopkeeperId: "fast", item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, random: 0.5 });
        const open = openingLine("fast", 4500, lang);
        const session: Session = { deal, lang, recent: [{ who: "shopkeeper", text: open }], turns: [] };
        const mp3 = await new Response(await speak({ text: lines[l.key], keeper: "whisper", lang })).arrayBuffer();
        const t0 = performance.now();
        const heard = await transcribe(new Blob([mp3], { type: "audio/mpeg" }), lang, deal.item);
        row.sttMs = Math.round(performance.now() - t0);
        await slot();
        const raw = await readIntent(heard.text, session);
        const move = understand(heard.text, heard.english, raw, deal);
        const { decision } = decide(deal, move);
        await slot();
        const reply = await phrase(decision, { ...session, recent: [...session.recent, { who: "buyer", text: heard.text }] }, "fast");
        const check = checkReply(reply, decision, "fast");
        Object.assign(row, { heard: heard.text, english: heard.english, intent: raw.intent, offer: move.offer, asksAgain: Boolean(move.offerUnclear), intentOk: l.intent.includes(raw.intent), offerOk: move.offer === l.offer, wrongPriceUsed: move.offer !== null && move.offer !== l.offer && !move.offerUnclear, reply, replyOk: check.ok || check.why, price: decision.price });
      } catch (e) {
        row.error = e instanceof Error ? e.message.slice(0, 200) : "unknown";
      }
    }
    return out;
  }));
  const all = rows.flat();
  const n = (k: string) => all.filter((r) => r[k] === true).length;
  const summary = { ranAt: new Date().toISOString(), lines: all.length, errors: all.filter((r) => r.error).length, intentOk: n("intentOk"), offerOk: n("offerOk"), asksAgain: n("asksAgain"), wrongPriceUsed: n("wrongPriceUsed"), repliesUsedAsWritten: n("replyOk") };
  writeFileSync("evals/results/languages.json", JSON.stringify({ summary, rows: all }, null, 1));
  console.log(JSON.stringify(summary));
  for (const l of REGIONAL) { const r = all.filter((x) => x.lang === l); console.log(l, `intent ${r.filter((x) => x.intentOk).length}/6 price ${r.filter((x) => x.offerOk).length}/6 stt ${r.map((x) => x.sttMs).join(",")}`); }
  for (const r of all) if (r.error || !r.intentOk || !r.offerOk || r.replyOk !== true) console.log(JSON.stringify(r));
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
