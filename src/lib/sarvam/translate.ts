import "server-only";
import { inScript, languageCode, usesHindi, type Language } from "@/lib/engine/languages";
import { hearingsDiffer } from "@/lib/engine/interpret";
import { parseAmounts } from "@/lib/engine/numbers";
import { guard } from "@/lib/server/guard";
import { sarvam } from "./client";

const cache = new Map<string, string>();
const MAX_CACHED = 300;

async function translate(input: string, from: Language, to: Language, model: "mayura:v1" | "sarvam-translate:v1"): Promise<string> {
  const id = `${from}|${to}|${input}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const res = await guard("translate", () => sarvam().text.translate(
    { input, source_language_code: languageCode(from), target_language_code: languageCode(to), model, mode: "formal" },
    { timeoutInSeconds: 3, maxRetries: 0 },
  ));
  const out = res.translated_text.trim();
  if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
  cache.set(id, out);
  return out;
}

/** What a line means, so the keyword rules and the number parser can read it. */
export const toEnglish = (text: string, from: Exclude<Language, "en">) => translate(text, from, "en", "mayura:v1");

/**
 * An English line in the buyer's language. In our first test Mayura changed a price written
 * in words from 3,500 to 3,600 in four languages, so prices travel as digits and are checked on arrival.
 */
export async function fromEnglish(text: string, to: Exclude<Language, "en">): Promise<string> {
  const out = await translate(text, "en", to, "sarvam-translate:v1");
  const prices = (s: string) => parseAmounts(s, { strict: true }).map((a) => a.value).join();
  if (prices(out) !== prices(text)) throw new Error("Translation changed a price");
  if (!inScript(out, to) || (usesHindi(to) && !/[\u0900-\u097f]/.test(out))) throw new Error("Translation is not in the right language");
  return out;
}

/**
 * What the shopkeeper said, in the shopper's language. Null when it cannot be translated
 * or a price changed on the way: showing nothing is better than showing a wrong price.
 */
export async function meaningOf(text: string, english: string | null, from: Language, to: Language): Promise<string | null> {
  const en = from === "en" ? text : english ?? (await toEnglish(text, from));
  if (hearingsDiffer(text, en)) return null;
  return to === "en" ? en : fromEnglish(en, to);
}
