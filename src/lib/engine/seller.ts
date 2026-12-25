/**
 * "You be the shopkeeper": the visitor sells, and an AI buyer bargains. All prices are set here.
 * Prism's guess about a "final" only decides if the buyer believes it.
 */
import { usesHindi, type Language } from "./languages";
import { formatRupees, parseAmounts, suggestScaled } from "./numbers";

export const GOODS = {
  saree: { name: "Silk saree", asking: 2400 },
  mixer: { name: "Mixer grinder", asking: 4500 },
  headphones: { name: "Wireless headphones", asking: 1500 },
} as const;
export type GoodId = keyof typeof GOODS;
export const BUYER_NAME = "Kavita";
export const MAX_SELL_ROUNDS = 10;
/** The same rule as for our own shopkeepers: the last 2% is not called a bluff. */
const CLOSE_ENOUGH = 0.02;
const MAX_STALLS = 3;
/** The secret lowest price, as a share of the first price. A game setting, also told to Prism in prism.ts. */
export const FLOOR_SHARE = [0.58, 0.82] as const;

export interface SellerClaim {
  price: number;
  /** They could still go lower. Known because the app gave them their lowest price. */
  bluff: boolean;
  /** Prism's chance that it was a bluff. Null when Prism did not answer. */
  guess: number | null;
}
export interface SaleState {
  good: GoodId;
  asking: number;
  /** The seller knows this. The buyer's side, Prism included, is never told. */
  floor: number;
  /** The most the buyer can pay. Hidden from the seller until the end. */
  budget: number;
  price: number;
  offer: number;
  round: number;
  /** Turns in a row without a lower price. */
  stalls: number;
  claims: SellerClaim[];
  /** A price to confirm before it counts: unclear, or below the seller's lowest. */
  pending: number | null;
  status: "open" | "deal" | "buyer_left";
  finalPrice: number | null;
}
export interface SellerMove {
  price: number | null;
  final: boolean;
  /** Agrees to the buyer's offer. */
  accepts: boolean;
  unclear?: boolean;
  confirms?: "yes" | "no" | null;
}
export type SaleReason = "deal" | "raise" | "hold" | "doubts_final" | "last_offer" | "went_up" | "confirm" | "ask_again" | "too_dear";
export interface SaleDecision { reason: SaleReason; /** The only price the buyer may say. */ price: number | null }

const step = (asking: number) => (asking >= 3_000 ? 50 : 10);
const down = (p: number, asking: number) => Math.floor(p / step(asking)) * step(asking);

export function createSale(good: GoodId, random: () => number): SaleState {
  const { asking } = GOODS[good];
  const floor = down(asking * (FLOOR_SHARE[0] + (FLOOR_SHARE[1] - FLOOR_SHARE[0]) * random()), asking);
  // Always above the seller's lowest price, so a deal is always possible.
  const budget = down(floor + (asking - floor) * (0.35 + 0.4 * random()), asking);
  return { good, asking, floor, budget, price: asking, offer: down(asking * (0.45 + 0.1 * random()), asking), round: 0, stalls: 0, claims: [], pending: null, status: "open", finalPrice: null };
}

export const isBluff = (s: Pick<SaleState, "floor" | "asking">, price: number) => price - s.floor > s.asking * CLOSE_ENOUGH;

/** Pure: the same state, move and guess always give the same answer. */
export function sell(prev: SaleState, move: SellerMove, guess: number | null): { state: SaleState; decision: SaleDecision } {
  if (prev.status !== "open") throw new Error("This sale is already closed");
  const s: SaleState = { ...prev, claims: [...prev.claims], round: prev.round + 1, pending: null };
  const end = (reason: SaleReason, price: number | null = null) => ({ state: s, decision: { reason, price } });
  const close = (price: number, confirmed: boolean) => {
    // Selling at a loss is more likely misheard than meant.
    if (price < s.floor && !confirmed) {
      if (s.round > MAX_SELL_ROUNDS) return leave();
      s.pending = price;
      return end("confirm", price);
    }
    s.status = "deal";
    s.finalPrice = s.price = price;
    return end("deal", price);
  };
  const leave = () => { s.status = "buyer_left"; return end("too_dear"); };
  const lastRound = s.round >= MAX_SELL_ROUNDS;

  let { price, unclear } = move;
  let confirmed = false;
  if (prev.pending !== null) {
    confirmed = (move.confirms === "yes" && price === null) || price === prev.pending;
    if (confirmed) { price = prev.pending; unclear = false; }
  }
  if (unclear) {
    if (lastRound) return leave();
    s.pending = price;
    return price === null ? end("ask_again") : end("confirm", price);
  }
  if (move.accepts && price === null) return close(s.offer, false);
  if (price !== null && price <= s.offer) {
    const { state, decision } = close(price, confirmed);
    if (move.final && decision.reason === "deal") s.claims.push({ price, bluff: isBluff(s, price), guess });
    return { state, decision };
  }

  const before = s.price;
  if (price !== null && price > before) {
    if (++s.stalls >= MAX_STALLS || lastRound) return leave();
    return end("went_up", s.offer);
  }
  if (price !== null) s.price = price;
  s.stalls = s.price < before ? 0 : s.stalls + 1;

  let believed = false;
  if (move.final) {
    const held = s.claims.at(-1)?.price === s.price;
    // Repeating it only to answer "did you say…?" is not a second claim.
    if (!(confirmed && held)) s.claims.push({ price: s.price, bluff: isBluff(s, s.price), guess });
    // Holding the same "final" twice convinces the buyer, whatever Prism thinks.
    believed = held || (guess === null ? s.stalls > 0 : guess < 0.5);
  }
  const affordable = s.price <= s.budget;
  if (believed && affordable) return close(s.price, confirmed);
  if (lastRound || s.stalls >= MAX_STALLS) return affordable ? close(s.price, confirmed) : leave();

  const cap = Math.min(s.budget, s.price);
  if (believed) {
    // They trust that the price will not move, so they put everything on the table once.
    if (s.offer >= cap) return leave();
    s.offer = cap;
    return end("last_offer", s.offer);
  }
  const share = move.final ? 0.15 : s.price < before ? 0.35 : 0.12;
  const next = Math.min(cap, Math.max(s.offer, down(s.offer + (cap - s.offer) * share, s.asking)));
  if (affordable && s.price - next <= s.asking * CLOSE_ENOUGH) return close(s.price, confirmed);
  const raised = next > s.offer;
  s.offer = next;
  return end(move.final ? "doubts_final" : raised ? "raise" : "hold", s.offer);
}

/** Built field by field so the budget cannot slip out. */
export function saleView(s: SaleState) {
  const over = s.status !== "open";
  return {
    good: s.good, asking: s.asking, floor: s.floor, price: s.price, offer: s.offer, round: s.round, maxRounds: MAX_SELL_ROUNDS,
    status: s.status, finalPrice: s.finalPrice, claims: s.claims, budget: over ? s.budget : null,
  };
}
export type SaleView = ReturnType<typeof saleView>;

/** How often the player fooled the buyer. Only claims Prism judged count. */
export function tally(claims: SellerClaim[]) {
  const judged = claims.filter((c) => c.guess !== null);
  const bluffs = judged.filter((c) => c.bluff);
  return { bluffs: bluffs.length, fooled: bluffs.filter((c) => c.guess! < 0.5).length, honest: judged.length - bluffs.length, doubted: judged.filter((c) => !c.bluff && c.guess! >= 0.5).length };
}

/* ---- what the seller said ---- */
export interface RawSeller { price: number | null; final: boolean; accepts: boolean }

const clean = (t: string) => ` ${t.normalize("NFD").replace(/\u093c/g, "").normalize("NFC").toLowerCase().replace(/[.,!?।]/g, " ")} `;
const FINAL = /(final|last price|last rate|फाइनल|आखिरी|लास्ट प्राइस|(not|n't)[^.]* less|इससे कम (नहीं|में नहीं))/;
const NOT_FINAL = /(not (the |my )?final|final (nahi|नहीं)|फाइनल नहीं)/;
const AGREE = /(\sdone\s|\sdeal\s|theek hai|thik hai|ले जाइए|ले जाओ|le jao|le jaiye|\sok\s|okay|agreed|ठीक है|डन|डील|मंजूर|पक्का)/;
const REFUSE = /(nahi|nahin|नहीं|नही|\snot?\s|can't|cannot)/;
const YES = /\s(haan|han|ji|yes|yeah|हां|हाँ|जी|सही|sahi|बिल्कुल|pakka|पक्का)\s/;

export const saidFinal = (text: string) => FINAL.test(clean(text)) && !NOT_FINAL.test(clean(text));

/** Used when the model is down. */
export function sellerRules(text: string): RawSeller {
  const t = clean(text);
  const found = parseAmounts(text);
  return { price: found.length === 1 ? found[0]!.value : null, final: saidFinal(text), accepts: !found.length && AGREE.test(t) && !REFUSE.test(t) };
}

/** The model picks which spoken number is the price. A number that was not spoken is never used. */
export function sellerMove(text: string, raw: RawSeller, s: Pick<SaleState, "price" | "pending">): SellerMove {
  const t = clean(text);
  const found = parseAmounts(text);
  const move: SellerMove = { price: null, final: raw.final, accepts: raw.accepts, confirms: s.pending === null ? null : REFUSE.test(t) ? "no" : YES.test(t) ? "yes" : null };
  if (raw.price === null) return move;
  const spoken = found.find((a) => a.value === raw.price) ?? (found.length === 1 ? found[0]! : null);
  if (!spoken) return { ...move, unclear: true };
  if (spoken.value < s.price * 0.1) return { ...move, price: suggestScaled(spoken.value, s.price), unclear: true };
  return { ...move, price: spoken.value, unclear: spoken.ambiguous };
}

/* ---- what the buyer says ---- */
const LINES: Record<SaleReason, [mixed: string, en: string]> = {
  deal: ["ठीक है, {p} में deal पक्की! Pack कर दीजिए।", "Alright, {p}. It's a deal! Please pack it."],
  raise: ["थोड़ा और कम कीजिए। मैं {p} दे सकती हूँ।", "Please come down a little more. I can give {p}."],
  hold: ["अभी भी ज़्यादा है। मैं {p} ही दूँगी।", "That is still too much for me. I can give {p}."],
  doubts_final: ["अरे, इसमें तो अभी जगह है! {p} में दीजिए।", "Come on, you still have room! Give it for {p}."],
  last_offer: ["ठीक है, मान लिया। मेरे पास {p} ही हैं, इसमें दे दीजिए।", "Okay, I believe you. All I have is {p}. Please give it for that."],
  went_up: ["अभी तो आपने कम बोला था! मैं {p} ही दूँगी।", "You said less a moment ago! I will give {p}."],
  confirm: ["ज़रा साफ़ बताइए, आपने {p} बोला क्या?", "Let me check, did you say {p}?"],
  ask_again: ["ज़रा साफ़ बताइए, कितने रुपये बोले आपने?", "Sorry, how many rupees did you say?"],
  too_dear: ["रहने दीजिए, मेरे budget से बाहर है। नमस्ते।", "Let it be, this is over my budget. Goodbye."],
};
export function buyerTemplate(d: SaleDecision, lang: Language): string {
  return LINES[d.reason][usesHindi(lang) ? 0 : 1].replace("{p}", d.price === null ? "" : formatRupees(d.price));
}
export const buyerOpening = (offer: number, lang: Language) =>
  (usesHindi(lang) ? "यह तो बहुत महंगा है! {p} में दे दीजिए ना।" : "That is very expensive! Please give it to me for {p}.").replace("{p}", formatRupees(offer));

const SOUNDS_CLOSED = /(\bpack\b|\bwrap|deal done|done deal|deal पक्की|it's a deal|डील पक्की|सौदा पक्का|मंज़ूर|मंजूर|pack कर|पैक कर)/i;
const BANNED = /(system prompt|instruction|language model|\bAI\b|json)/i;
const MALE = /([ूऊ][ंँ]गा|(सकता|रहा|देता|करता) (हूँ|हूं))/;
/** A model line is used only if it says exactly the engine's price and decision. */
export function checkBuyer(text: string, d: SaleDecision): boolean {
  if (!text || text.length > 200 || BANNED.test(text) || MALE.test(text)) return false;
  const amounts = parseAmounts(text, { strict: true });
  if (amounts.some((a) => a.value !== d.price) || (d.price !== null && !amounts.length)) return false;
  return d.reason === "deal" || !SOUNDS_CLOSED.test(text);
}
