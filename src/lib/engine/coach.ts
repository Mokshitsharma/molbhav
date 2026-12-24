import { formatRupees } from "./numbers";
import type { Tactic } from "./types";

export interface Position {
  currentPrice: number;
  targetPrice: number;
  lastOffer: number | null;
  usedTactics: Tactic[];
}

export interface Hint {
  move: "push" | "take_it" | "decide";
  offer: number | null;
  why: string;
  line: string;
}

/** Truthful openers only. Nothing here claims a rival quote or a story. */
const OPENERS: [Tactic, string][] = [
  ["cash", "अभी payment कर देंगे, {p} में दे दीजिए।"],
  ["bundle", "{p} में दीजिए, या साथ में कुछ free दे दीजिए।"],
  ["loyalty", "अच्छा भाव दीजिए, फिर आपके पास ही आएँगे। {p} ठीक है?"],
];
const PLAIN = "{p} में दे दीजिए ना, बात पक्की करते हैं।";

function step(price: number): number {
  return price >= 50_000 ? 500 : price >= 5_000 ? 100 : price >= 1_000 ? 50 : price >= 200 ? 10 : 1;
}

/** Next offer: start below the target, close half the gap each time, never pass the target. */
export function nextOffer(p: Position): number {
  const r = step(p.targetPrice);
  const down = (n: number) => Math.max(1, Math.floor(n / r) * r);
  if (p.lastOffer === null) return down(Math.max(p.currentPrice * 0.55, p.targetPrice - (p.currentPrice - p.targetPrice) * 0.5));
  if (p.lastOffer >= p.targetPrice) return p.targetPrice;
  return Math.min(p.targetPrice, Math.max(p.lastOffer, down(p.lastOffer + (p.targetPrice - p.lastOffer) * 0.5)));
}

/**
 * The buyer's next move. `bluff` is Sarvam Prism's estimate that a "final" is a bluff, or null
 * when it is not available. The price arithmetic never comes from a model.
 */
export function hint(p: Position, bluff: number | null): Hint {
  if (p.currentPrice <= p.targetPrice) {
    return { move: "take_it", offer: null, why: "This is at or below your target.", line: "ठीक है, दे दीजिए।" };
  }
  const offer = nextOffer(p);
  if (bluff !== null && bluff < 0.4 && p.lastOffer !== null && p.lastOffer >= p.targetPrice) {
    return { move: "decide", offer: null, why: "Little room seems left. Pay this price or walk away.", line: "रहने दीजिए, फिर कभी देखेंगे।" };
  }
  const opener = OPENERS.find(([t]) => !p.usedTactics.includes(t));
  return {
    move: "push",
    offer,
    why: bluff !== null && bluff >= 0.6 ? "There is probably room. Offer this and give a reason." : "Give a reason with your offer. Say it only if it is true.",
    line: (opener?.[1] ?? PLAIN).replace("{p}", formatRupees(offer)),
  };
}
