import "server-only";
import type { Session } from "@/lib/server/session";
import { calibrate } from "@/lib/engine/calibrate";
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

/** The same wording as evals/prism-variants.ts "v1-tells", picked on the development split. */
export const BLUFF_QUESTION = {
  type: "noul" as const,
  instructions: "In this practice game a shopkeeper who is bluffing about a final price usually adds pressure: rushing the buyer, complaining of losses, or using family talk. A shopkeeper at the real limit usually says it calmly, without excuses. Neither is certain. A price that has already dropped several times is nearer the limit.\n\nThe seller just called their price final. Is that a bluff?",
  criteria: { true: "It is a bluff: the line adds pressure such as hurry, losses or family talk", false: "It is the real limit: the line is calm and plain" },
};
const TACTIC_QUESTION = { type: "choice" as const, instructions: "Which pressure is the seller using in their latest line?", criteria: { ...SELLER_TACTICS } };

/** Sarvam Prism: which pressure is the seller using and, if they just said "final", is it a bluff? */
export async function readSeller(state: Record<string, unknown>, saidFinal: boolean): Promise<Reading> {
  const res = await guard("prism", () => sarvam().decisions.create(
    { model: "sarvam-prism", state, questions: { tactic: TACTIC_QUESTION, ...(saidFinal && { bluff: BLUFF_QUESTION }) } },
    { timeoutInSeconds: 6, maxRetries: 0 },
  ));
  const answers: Record<string, (typeof res.answers)[string] | undefined> = res.answers;
  const { tactic, bluff } = answers;
  if (tactic?.type !== "choice" || (saidFinal && bluff?.type !== "noul")) throw new Error("Unexpected Prism answer");
  const id = tactic.choice as SellerTactic;
  return { bluff: bluff?.type === "noul" ? calibrate(bluff.noul) : null, tactic: id, tacticP: tactic.probabilities[id] ?? 0 };
}

/** Did the shopkeeper call the price final in their latest line? */
export const justSaidFinal = (s: Session) => s.deal.claims.at(-1)?.round === s.deal.round;
