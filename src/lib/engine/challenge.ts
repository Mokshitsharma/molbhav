import { createDeal } from "./engine";
import type { Scorecard } from "./score";
import type { DealState, ShopkeeperId } from "./types";

/** What one player did. No names, no words they said. */
export interface Played { finalPrice: number | null; score: number; bluffs: number; caught: number }
/** Sealed into the link. The floor and seed never leave the server unsealed. */
export interface Challenge { item: string; /** Pieces, in a stock deal. */ quantity?: number; askingPrice: number; targetPrice: number; shopkeeperId: ShopkeeperId; floor: number; seed: number; played: Played }
/** What the friend may see before playing. */
export type PublicChallenge = Omit<Challenge, "floor" | "seed">;

export function played(card: Pick<Scorecard, "finalPrice" | "score" | "claims">): Played {
  const bluffs = card.claims.filter((c) => c.bluff);
  return { finalPrice: card.finalPrice, score: card.score, bluffs: bluffs.length, caught: bluffs.filter((c) => c.caught).length };
}
export function makeChallenge(d: DealState, p: Played): Challenge {
  return { item: d.item, ...(d.quantity && { quantity: d.quantity }), askingPrice: d.askingPrice, targetPrice: d.targetPrice, shopkeeperId: d.shopkeeperId, floor: d.floor, seed: d.seed, played: p };
}
export const publicChallenge = ({ item, quantity, askingPrice, targetPrice, shopkeeperId, played: p }: Challenge): PublicChallenge => ({ item, ...(quantity && { quantity }), askingPrice, targetPrice, shopkeeperId, played: p });

/** The same shopkeeper in the same mood, with the same secret lowest price. */
export function dealFrom(c: Challenge): DealState {
  return { ...createDeal({ ...c, random: c.seed / 0x7fffffff }), floor: c.floor, seed: c.seed };
}

/** The lower price wins. A deal beats no deal. At the same price, the better score wins. */
export function whoWon(me: Played, friend: Played): "me" | "friend" | "tie" {
  const price = (p: Played) => p.finalPrice ?? Infinity;
  if (price(me) !== price(friend)) return price(me) < price(friend) ? "me" : "friend";
  return me.score === friend.score ? "tie" : me.score > friend.score ? "me" : "friend";
}
