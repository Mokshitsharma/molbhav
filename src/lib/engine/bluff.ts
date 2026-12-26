import { squeeze } from "./supply";
import type { DealState, ShopkeeperId } from "./types";

/** Everything here can be seen or heard by the buyer. The secret lowest price is never used. */
export interface FinalFacts {
  shopkeeperId: ShopkeeperId;
  askingPrice: number;
  price: number;
}

/**
 * Fitted by `npm run fit:bluff` on the 182 tuning claims in evals/bluff-sim.json, never on the held-out ones.
 * A bluff is likelier when the line has pressure in it, and less likely the further the price has come down.
 */
export const WEIGHTS = { base: 7.48, pressure: 1.02, drop: -3.98, keeper: { friendly: 0, stubborn: -2.41, fast: -0.94 } };

/** The features, in the order the fit uses them. The drop is in tenths of the first price. */
export const features = (f: FinalFacts, pressure: number) =>
  [1, pressure, ((f.askingPrice - f.price) / f.askingPrice) * 10, Number(f.shopkeeperId === "stubborn"), Number(f.shopkeeperId === "fast")];

/** Chance that a "final price" is a bluff. `pressure` is Sarvam Prism's chance that the line pushes the buyer. */
export function bluffChance(f: FinalFacts, pressure: number): number {
  const w = [WEIGHTS.base, WEIGHTS.pressure, WEIGHTS.drop, WEIGHTS.keeper.stubborn, WEIGHTS.keeper.fast];
  const z = features(f, pressure).reduce((sum, x, i) => sum + x * w[i], 0);
  // Never fully sure: a needle at 0 or 100 would be a promise.
  return Math.min(0.97, Math.max(0.03, 1 / (1 + Math.exp(-z))));
}

/** The facts for the shopkeeper's latest line, or null if they did not call the price final. */
export function finalFacts(d: DealState): FinalFacts | null {
  const claim = d.claims.at(-1);
  // Stock prices move less, so a drop there counts for more.
  const price = claim && d.askingPrice - (d.askingPrice - claim.price) / squeeze(d.quantity);
  return claim?.round === d.round && price !== undefined ? { shopkeeperId: d.shopkeeperId, askingPrice: d.askingPrice, price } : null;
}
