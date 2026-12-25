import "server-only";
import { inScript, isRegional, type Language } from "@/lib/engine/languages";
import { hearingsDiffer } from "@/lib/engine/interpret";
import { BUYER_NAME, buyerTemplate, checkBuyer, GOODS, saidFinal, sell, sellerMove, sellerRules, type RawSeller, type SaleDecision, type SaleState } from "@/lib/engine/seller";
import { NATIVE_SCALE } from "@/lib/engine/reply";
import { withoutOneRupee } from "@/lib/engine/copilot";
import { phraseBuyer, readSale } from "@/lib/sarvam/chat";
import { judgeFinal } from "@/lib/sarvam/prism";
import { fromEnglish } from "@/lib/sarvam/translate";
import { sarvamFailure } from "./http";

export interface Sale { state: SaleState; lang: Language; recent: { who: "seller" | "buyer"; text: string }[]; prices: number[] }

/** Everything the buyer has seen or heard. The seller's lowest price is left out on purpose. */
export const buyerSees = (s: Sale, latest: string, price: number) => ({
  setting: "A bargaining game in an Indian shop, in an Indian language or English. Prices in rupees.",
  item: GOODS[s.state.good].name,
  first_price: s.state.asking,
  price_now: price,
  price_down_percent: Math.round((1 - price / s.state.asking) * 100),
  seller_prices_so_far: price === s.prices.at(-1) ? s.prices : [...s.prices, price],
  buyer_last_offer: s.state.offer,
  times_seller_said_final: s.state.claims.length + 1,
  conversation: s.recent,
  seller_latest_line: latest,
});

/** One seller line in, one buyer line out. */
export async function takeSale(sale: Sale, heard: string, english: string | null) {
  const { state } = sale;
  const text = withoutOneRupee(english ?? heard);
  const judge = (price: number | null) => judgeFinal(buyerSees(sale, heard, Math.min(price ?? state.price, state.price))).catch((e) => { sarvamFailure("prism-sale", e); return null; });
  // Prism starts at once when the keywords say "final", beside the model that reads the line.
  const rules = sellerRules(text);
  const early = saidFinal(text) ? judge(rules.price) : null;
  let raw: RawSeller;
  try { raw = await readSale(heard, sale); } catch (e) { sarvamFailure("sale-intent", e); raw = rules; }
  const move = sellerMove(text, raw, state);
  if (english && move.price !== null && hearingsDiffer(withoutOneRupee(heard), text)) move.unclear = true;
  const guess = move.final && !move.unclear ? await (early && move.price === rules.price ? early : judge(move.price)) : null;

  const { state: next, decision } = sell(state, move, guess);
  const recent = [...sale.recent, { who: "seller" as const, text: heard }].slice(-5);
  const reply = await say(decision, { ...sale, recent });
  const prices = next.price === sale.prices.at(-1) ? sale.prices : [...sale.prices, next.price];
  const claimed = next.claims.length > state.claims.length ? next.claims.at(-1)! : null;
  return { next: { ...sale, state: next, prices, recent: [...recent, { who: "buyer" as const, text: reply.text }].slice(-6) }, reply, claimed };
}

async function say(d: SaleDecision, sale: Sale): Promise<{ text: string; lang: Language }> {
  try {
    const said = await phraseBuyer(d, sale, BUYER_NAME);
    if (checkBuyer(said, d) && !NATIVE_SCALE.test(said) && inScript(said, sale.lang)) return { text: said, lang: sale.lang };
  } catch (e) { sarvamFailure("sale-phrase", e); }
  return plain(buyerTemplate(d, sale.lang), sale.lang);
}
/** Our own line, translated when the language is not one we write by hand. English if that fails. */
export async function plain(line: string, lang: Language): Promise<{ text: string; lang: Language }> {
  if (!isRegional(lang)) return { text: line, lang };
  try { return { text: await fromEnglish(line, lang), lang }; } catch (e) { sarvamFailure("translate", e); return { text: line, lang: "en" }; }
}
