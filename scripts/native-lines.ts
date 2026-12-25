/**
 * Makes src/lib/engine/native-lines.json: backup lines in nine languages, for when the model is
 * slow or wrong. Sarvam 105B writes them once from the English lines, and code checks every price.
 */
import { writeFileSync } from "node:fs";
import { SarvamAIClient } from "sarvamai";
import { LANGUAGE_NAMES, REGIONAL, type Regional } from "../src/lib/engine/languages";
import { ASK_AGAIN, checkReply, FINAL_LINES, LINES, openingLine } from "../src/lib/engine/reply";
import type { Decision, Tell } from "../src/lib/engine/types";

const PRICE = 4100;
const finals = Object.fromEntries(Object.entries(FINAL_LINES).map(([k, v]) => [k, v.en[0]!]));
const meaning: Record<string, string> = {
  ...Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, v.en[0]!.replace("{p}", "₹4,100")])),
  ask_again: ASK_AGAIN.en[0]!,
  ...finals,
  open_friendly: openingLine("friendly", PRICE, "en").replace("This one", "This item"),
  open_stubborn: openingLine("stubborn", PRICE, "en"),
  open_fast: openingLine("fast", PRICE, "en").replace("piece", "item"),
};
const CONSENT = "Is it okay if I use my phone to help me understand what we are saying?";

/** Null when the line is safe to use, otherwise what is wrong with it. */
function problem(key: string, line: string): string | null {
  if (key === "consent") return line && !/\d/.test(line) ? null : "no numbers allowed";
  if (key in finals) {
    const d: Decision = { action: "hold", price: PRICE, isFinal: true, tell: key as Tell, reason: "at_limit" };
    if (/\d/.test(line)) return "no numbers allowed";
    if (!/final/i.test(line)) return 'must contain the English word "final"';
    const c = checkReply(`₹4,100. ${line}`, d);
    return c.ok ? null : c.why;
  }
  const priced = meaning[key].includes("₹4,100");
  if (priced && line.split("₹4,100").length !== 2) return "must contain ₹4,100 exactly once";
  if (!priced && /\d/.test(line)) return "no numbers allowed";
  const closes = key === "met_price" || key === "good_offer";
  const c = checkReply(line, { action: closes ? "accept" : key === "confirm_amount" ? "clarify" : "counter", price: priced ? PRICE : null, isFinal: false, tell: null, reason: "conceded" });
  return c.ok ? null : c.why;
}

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY! });
async function write(lang: Regional, gender: "f" | "m") {
  const done: Record<string, string> = {};
  let todo: Record<string, string> = { ...meaning, consent: CONSENT };
  let notes: Record<string, string> = {};
  for (let round = 0; round < 10 && Object.keys(todo).length; round++) {
    const keys = Object.keys(todo);
    const res = await client.chat.completionsV2({
      model: "sarvam-105b-conversations", stream: false, temperature: round ? 0.7 : 0.3, max_tokens: 4000,
      messages: [
        { role: "system", content: `You write lines for a shopkeeper character, a ${gender === "f" ? "woman" : "man"} in a local bazaar, talking to a customer.\nWrite each line in natural spoken ${LANGUAGE_NAMES[lang].name}, in its own script, the way real shopkeepers talk. Do not translate word by word. Keep every line under 18 words.\nAlways use the polite "you". Never guess if the customer is a man or a woman. Where verbs show gender, use ${gender === "f" ? "feminine" : "masculine"} forms for the shopkeeper.\nWhere the meaning has ₹4,100, write exactly ₹4,100 once. Otherwise write no numbers at all.\n"piece" or "item" means the product for sale. The keys calm, hurry, loss and rapport must contain the English word "final"; no other line may say final or last price.\nThe key "consent" is the customer politely asking the shopkeeper.\nReturn JSON with the same keys.` },
        { role: "user", content: JSON.stringify({ meanings: todo, ...(round && { fix_these_problems: notes }) }) },
      ],
      response_format: { type: "json_schema", json_schema: { name: "lines", strict: true, schema: { type: "object", additionalProperties: false, required: keys, properties: Object.fromEntries(keys.map((k) => [k, { type: "string" }])) } } },
    }, { timeoutInSeconds: 60, maxRetries: 2 });
    let out: Record<string, string> = {};
    try { out = JSON.parse(res.choices[0]?.message?.content ?? "{}"); } catch { continue; }
    notes = {};
    for (const k of keys) {
      const line = String(out[k] ?? "").trim();
      const bad = problem(k, line);
      if (bad) { notes[k] = bad; if (round > 2) console.log(lang, gender, k, bad, line); }
      else done[k] = line.replace("₹4,100", "{p}");
    }
    todo = Object.fromEntries(Object.keys(notes).map((k) => [k, todo[k]]));
  }
  if (Object.keys(todo).length) throw new Error(`${lang} ${gender}: ${JSON.stringify(notes)}`);
  // Same order every time, so a rerun gives a readable diff.
  return Object.fromEntries([...Object.keys(meaning), "consent"].map((k) => [k, done[k]]));
}

async function main() {
  const all = Object.fromEntries(await Promise.all(REGIONAL.map(async (l) => {
    const [f, m] = await Promise.all([write(l, "f"), write(l, "m")]);
    return [l, { f, m }] as const;
  })));
  writeFileSync("src/lib/engine/native-lines.json", JSON.stringify(all, null, 1) + "\n");
  for (const l of REGIONAL) console.log(l, all[l].f.open_friendly, "|", all[l].m.open_fast, "|", all[l].m.too_low, "|", all[l].m.hurry, "|", all[l].f.consent);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
