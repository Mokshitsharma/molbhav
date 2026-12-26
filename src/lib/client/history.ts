import { useMemo, useSyncExternalStore } from "react";
import { makeGoal, type Goal, type Practice, type Purchase } from "@/lib/engine/progress";
import type { Scorecard } from "@/lib/engine/score";
import type { ShopkeeperId } from "@/lib/engine/types";

/** Everything here stays in this browser. */
export type Attempt = Practice & { savings: number };
const KEYS = { attempts: "molbhav.attempts", real: "molbhav.real", goal: "molbhav.goal" };
const CHANGED = "molbhav.changed";

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Private browsing: nothing is kept.
  }
}
const list = <T>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
const asGoal = (v: unknown): Goal | null => {
  const g = v as Goal | null;
  return g && g.amount > 0 && g.year > 0 && Number.isFinite(g.from) ? g : null;
};

/** Saves this attempt and returns the earlier ones on the same quote. */
export function remember(card: Scorecard, item: string, shopkeeperId: ShopkeeperId): Attempt[] {
  const all = list<Attempt>(read(KEYS.attempts));
  const { askingPrice, targetPrice, finalPrice, score, practiceSavings, mistake } = card;
  const claims = card.claims.map(({ bluff, caught, tell }) => ({ bluff, caught, tell }));
  write(KEYS.attempts, [...all, { at: Date.now(), item, ...(card.quantity && { quantity: card.quantity }), askingPrice, targetPrice, shopkeeperId, score, finalPrice, savings: practiceSavings, mistake, claims }].slice(-50));
  return all.filter((a) => a.item === item && a.askingPrice === askingPrice && a.targetPrice === targetPrice && a.shopkeeperId === shopkeeperId && a.quantity === card.quantity);
}

/** A real purchase, as reported by the user on this device. */
export const logReal = (d: Omit<Purchase, "at">) => write(KEYS.real, [...list<Purchase>(read(KEYS.real)), { at: Date.now(), ...d }].slice(-500));
export const removeReal = (at: number) => write(KEYS.real, list<Purchase>(read(KEYS.real)).filter((d) => d.at !== at));
export const setGoal = (amount: number) => write(KEYS.goal, makeGoal(amount, asGoal(read(KEYS.goal)), Date.now()));

const subscribe = (f: () => void) => {
  window.addEventListener(CHANGED, f);
  window.addEventListener("storage", f);
  return () => { window.removeEventListener(CHANGED, f); window.removeEventListener("storage", f); };
};
const snapshot = () => JSON.stringify([read(KEYS.goal), read(KEYS.real), read(KEYS.attempts)]);

/** The server renders an empty history; the browser fills it in. */
export function useHistory() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "[]");
  return useMemo(() => {
    const [goal, real, attempts] = JSON.parse(raw) as unknown[];
    return { goal: asGoal(goal), real: list<Purchase>(real), attempts: list<Attempt>(attempts) };
  }, [raw]);
}
