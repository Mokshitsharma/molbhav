import type { Scorecard } from "@/lib/engine/score";
import type { ShopkeeperId } from "@/lib/engine/types";

export interface Attempt { at: number; item: string; askingPrice: number; targetPrice: number; shopkeeperId: ShopkeeperId; score: number; finalPrice: number | null; savings: number }
const KEY = "molbhav.attempts";

function load(): Attempt[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Saves this attempt in the browser and returns the earlier ones on the same quote. */
export function remember(card: Scorecard, item: string, shopkeeperId: ShopkeeperId): Attempt[] {
  const all = load();
  const { askingPrice, targetPrice, finalPrice, score, practiceSavings } = card;
  const earlier = all.filter((a) => a.item === item && a.askingPrice === askingPrice && a.targetPrice === targetPrice && a.shopkeeperId === shopkeeperId);
  try {
    localStorage.setItem(KEY, JSON.stringify([...all, { at: Date.now(), item, askingPrice, targetPrice, shopkeeperId, score, finalPrice, savings: practiceSavings }].slice(-50)));
  } catch {
    // Private browsing: the comparison is simply not kept.
  }
  return earlier;
}

export interface RealDeal { at: number; item: string; quoted: number; paid: number }
const REAL = "molbhav.real";

/** Real purchases, as reported by the user on this device. */
export function realDeals(): RealDeal[] {
  try {
    const v = JSON.parse(localStorage.getItem(REAL) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
export function logReal(d: Omit<RealDeal, "at">) {
  try {
    localStorage.setItem(REAL, JSON.stringify([...realDeals(), { at: Date.now(), ...d }].slice(-100)));
  } catch {
    // Private browsing: nothing is kept.
  }
}
