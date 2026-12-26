import "server-only";
import type { Session } from "@/lib/server/session";
import { bluffChance, type FinalFacts } from "@/lib/engine/bluff";
import { guard } from "@/lib/server/guard";
import { sarvam } from "./client";

export const SELLER_TACTICS = {
  final_price: "Says this is the final or last price",
  quality: "Praises quality, brand or durability",
  loss: "Says they lose money or make no profit at a lower price",
  rapport: "Uses warmth, family words or guilt",
  hurry: "Pushes the buyer to decide fast or mentions other customers",
  plain: "Only states or asks about a price, with no pressure",
} as const;
export type SellerTactic = keyof typeof SELLER_TACTICS;

export interface Reading {
  /** Estimated chance that the "final price" just claimed is a bluff. Null when none was claimed. */
  bluff: number | null;
  tactic: SellerTactic;
  tacticP: number;
}

/** What a buyer could see or hear. The floor and the bluff record are left out. */
export function visibleState(s: Session) {
  const prices = [s.deal.askingPrice, ...s.turns.map((t) => t.after)].filter((p, i, a) => i === 0 || p !== a[i - 1]);
  return {
    setting: "Bargaining in an Indian shop, in Hindi, Hinglish or English. Prices in rupees.",
    item: s.deal.item,
    seller_prices_so_far: prices,
    buyer_last_offer: s.deal.lastOffer,
    times_seller_said_final: s.deal.claims.length,
    conversation: s.recent,
  };
}

/** Only what is in the line. How much it says about a bluff is worked out in src/lib/engine/bluff.ts. */
export const PRESSURE_QUESTION = {
  type: "noul" as const,
  instructions: "Look only at the seller's latest line. Calling the price final is not pressure by itself, and neither is a polite question, a family word such as beta or bhaiya, or praise of the item. Does the line also push the buyer with hurry or other waiting customers, a complaint about loss or no profit, or a claim that the buyer is like family and gets a special favour?",
  criteria: { true: "The line has hurry, waiting customers, loss, no profit, or a like-family favour", false: "The line only gives the final price, calmly" },
};
const TACTIC_QUESTION = { type: "choice" as const, instructions: "Which pressure is the seller using in their latest line?", criteria: { ...SELLER_TACTICS } };

/** Sarvam Prism: which pressure is the seller using and, if they just said "final", how much does the line push? */
export async function readSeller(state: Record<string, unknown>, final: FinalFacts | null): Promise<Reading> {
  const res = await guard("prism", () => sarvam().decisions.create(
    { model: "sarvam-prism", state, questions: { tactic: TACTIC_QUESTION, ...(final && { pressure: PRESSURE_QUESTION }) } },
    { timeoutInSeconds: 6, maxRetries: 0 },
  ));
  const answers: Record<string, (typeof res.answers)[string] | undefined> = res.answers;
  const { tactic, pressure } = answers;
  if (tactic?.type !== "choice" || (final && pressure?.type !== "noul")) throw new Error("Unexpected Prism answer");
  const id = tactic.choice as SellerTactic;
  return { bluff: final && pressure?.type === "noul" ? bluffChance(final, pressure.noul) : null, tactic: id, tacticP: tactic.probabilities[id] ?? 0 };
}

/**
 * A real person selling, so our shopkeepers' habits do not apply. The 18% to 42% is a rule of this
 * game (see FLOOR_SHARE in seller.ts). The wording was picked on a few lines of our own and has not
 * been measured on real people, so the screens call the answer a guess.
 */
const PERSON_QUESTION = {
  type: "noul" as const,
  instructions: "In this game the seller's secret lowest price is anywhere from 18% to 42% below the first price, so a small price_down_percent hints at a bluff and a large one at the truth. Tone counts as much: hurry, losses, flattery and excuses hint at a bluff, and a calm, plain line hints at the truth. The seller just called their price final. Is that a bluff?",
  criteria: { true: "It is a bluff: they still have room to go lower", false: "It is honest: they are at or very near their lowest price" },
};
/** The chance that the visitor's own "final price" is a bluff. */
export async function judgeFinal(state: Record<string, unknown>): Promise<number> {
  const res = await guard("prism", () => sarvam().decisions.create({ model: "sarvam-prism", state, questions: { bluff: PERSON_QUESTION } }, { timeoutInSeconds: 4, maxRetries: 0 }));
  const bluff = (res.answers as Record<string, (typeof res.answers)[string] | undefined>).bluff;
  if (bluff?.type !== "noul") throw new Error("Unexpected Prism answer");
  return bluff.noul;
}
