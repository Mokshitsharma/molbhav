import { usesHindi, type Language } from "./languages";
import { formatRupees } from "./numbers";
import { rateStep, squeeze } from "./supply";
import type { Tactic } from "./types";

export interface Position {
  currentPrice: number;
  targetPrice: number;
  lastOffer: number | null;
  usedTactics: Tactic[];
  /** Pieces ordered, when the price is a rate for stock. */
  quantity?: number;
}

export interface Hint {
  move: "push" | "take_it" | "decide";
  offer: number | null;
  why: string;
  line: string;
}

/** Truthful openers only. Nothing here claims a rival quote or a story. */
const OPENERS: [Tactic, string, string][] = [
  ["cash", "अभी payment कर देंगे, {p} में दे दीजिए।", "I will pay right now. Please give it for {p}."],
  ["bundle", "{p} में दीजिए, या साथ में कुछ free दे दीजिए।", "Please give it for {p}, or add something free with it."],
  ["loyalty", "अच्छा भाव दीजिए, फिर आपके पास ही आएँगे। {p} ठीक है?", "Give me a good price and I will come back to you. Is {p} okay?"],
];
/** True for anyone ordering stock. */
const BULK: [Tactic, string, string] = ["bulk", "पूरा माल एक साथ ले रहे हैं, {p} का rate लगाइए।", "I am taking the whole lot together. Please make it {p} a piece."];
const PLAIN = ["{p} में दे दीजिए ना, बात पक्की करते हैं।", "Please give it for {p} and we have a deal."];

function step(price: number): number {
  return price >= 50_000 ? 500 : price >= 5_000 ? 100 : price >= 1_000 ? 50 : price >= 200 ? 10 : 1;
}

/** Next offer: start below the target, close half the gap each time, never pass the target. */
export function nextOffer(p: Position): number {
  const r = p.quantity ? rateStep(p.targetPrice) : step(p.targetPrice);
  const down = (n: number) => Math.max(r < 1 ? r : 1, Math.floor(n / r) * r);
  if (p.lastOffer === null) return down(Math.max(p.currentPrice * (1 - 0.45 * squeeze(p.quantity)), p.targetPrice - (p.currentPrice - p.targetPrice) * 0.5));
  if (p.lastOffer >= p.targetPrice) return p.targetPrice;
  return Math.min(p.targetPrice, Math.max(p.lastOffer, down(p.lastOffer + (p.targetPrice - p.lastOffer) * 0.5)));
}

/**
 * The buyer's next move. `bluff` is Sarvam Prism's estimate that a "final" is a bluff, or null
 * when it is not available. The price arithmetic never comes from a model.
 */
export function hint(p: Position, bluff: number | null, lang: Language = "hinglish"): Hint {
  const hindi = usesHindi(lang);
  if (p.currentPrice <= p.targetPrice) {
    return { move: "take_it", offer: null, why: "This is at or below your target.", line: hindi ? "ठीक है, दे दीजिए।" : "Okay, I will take it." };
  }
  const offer = nextOffer(p);
  if (bluff !== null && bluff < 0.4 && p.lastOffer !== null && p.lastOffer >= p.targetPrice) {
    return { move: "decide", offer: null, why: "The price can hardly go lower. Pay it or walk away.", line: hindi ? "रहने दीजिए, फिर कभी देखेंगे।" : "Let it be. Maybe another time." };
  }
  const opener = (p.quantity ? [BULK, ...OPENERS] : OPENERS).find(([t]) => !p.usedTactics.includes(t));
  return {
    move: "push",
    offer,
    why: bluff !== null && bluff >= 0.6 ? "There is probably room. Offer this and give a reason." : "Give a reason with your offer. Say it only if it is true.",
    line: (opener ? opener[hindi ? 1 : 2] : PLAIN[hindi ? 0 : 1]).replace("{p}", formatRupees(offer)),
  };
}
