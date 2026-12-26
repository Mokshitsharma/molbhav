import type { Mistake } from "./score";
import type { Values } from "./languages";
import type { ShopkeeperId, Tell } from "./types";

/** Money goal for one calendar year. Only real purchases the user reports count, never practice. */
export interface Goal { amount: number; year: number; /** Purchases before this do not count. */ from: number }
export interface Purchase { at: number; item: string; quoted: number; paid: number }
export interface Practice {
  at: number; item: string; /** Pieces, in a stock deal. */ quantity?: number; askingPrice: number; targetPrice: number; shopkeeperId: ShopkeeperId; score: number; finalPrice: number | null;
  /** Missing on attempts saved by older versions. */
  mistake?: Mistake;
  claims?: { bluff: boolean; caught: boolean; tell: Tell }[];
}

export const MAX_GOAL = 10_000_000;

/** In December people plan the next year. Changing the amount keeps what was already saved. */
export function makeGoal(amount: number, old: Goal | null, now: number): Goal {
  const d = new Date(now);
  const year = d.getFullYear() + (d.getMonth() === 11 ? 1 : 0);
  if (!old) return { amount, year, from: 0 };
  if (d.getFullYear() > old.year) return { amount, year, from: new Date(old.year + 1, 0, 1).getTime() };
  return { ...old, amount };
}

export const totalSaved = (deals: Purchase[]) => deals.reduce((n, d) => n + Math.max(0, d.quoted - d.paid), 0);

export function goalProgress(goal: Goal, deals: Purchase[], now: number) {
  const end = new Date(goal.year + 1, 0, 1).getTime();
  const saved = totalSaved(deals.filter((d) => d.at >= goal.from && d.at < end));
  const left = Math.max(0, goal.amount - saved);
  const from = new Date(Math.max(now, new Date(goal.year, 0, 1).getTime()));
  const months = 12 - from.getMonth();
  const over = now >= end;
  return { saved, left, percent: Math.min(100, Math.floor((100 * saved) / goal.amount)), over, perMonth: over ? 0 : Math.ceil(left / months) };
}

export interface NextPractice { title: string; /** Fills the {gaps} in the title. */ values?: Values; tip: string; keeper: ShopkeeperId }

const TELL_TEXT: Record<Tell, { name: string; keeper: ShopkeeperId; tip: string }> = {
  hurry: { name: "being hurried", keeper: "fast", tip: "When they rush you, slow down. Pause, then repeat your price." },
  loss: { name: "“I am losing money”", keeper: "stubborn", tip: "Stay kind, but it is not your problem to solve. Repeat your price with a reason." },
  rapport: { name: "family talk", keeper: "friendly", tip: "Be just as warm back, and keep your price." },
  calm: { name: "a calm “final”", keeper: "fast", tip: "Even a calm “final” can move. Give one more reason before you agree." },
};
const MISTAKE_TEXT: Partial<Record<Mistake, { title: string; tip: string }>> = {
  went_backwards: { title: "You sometimes lower an offer you already made.", tip: "Only move up, in small steps." },
  too_low: { title: "Some of your offers are too low to be taken seriously.", tip: "Start a little below your target, not at half the price." },
  opened_high: { title: "You often open at your target price.", tip: "Open below your target, so you have room to move up." },
  no_reason: { title: "You often ask for less without a reason.", tip: "Give one true reason with each offer, like paying now." },
  no_offer: { title: "You often wait for them to name a price.", tip: "Say your own price early in the talk." },
};

/** Bluffs that ended in a deal at the bluffed price. The same rule as the scorecard. */
export function habits(attempts: Practice[]) {
  const seen = new Map<Tell, { faced: number; fell: number }>();
  for (const a of attempts) for (const c of a.claims ?? []) {
    if (!c.bluff) continue;
    const h = seen.get(c.tell) ?? { faced: 0, fell: 0 };
    h.faced++;
    if (!c.caught && a.finalPrice !== null) h.fell++;
    seen.set(c.tell, h);
  }
  return [...seen].map(([tell, h]) => ({ tell, name: TELL_TEXT[tell].name, ...h })).sort((a, b) => b.fell - a.fell || b.fell / b.faced - a.fell / a.faced);
}

/** What to practise next, from recent attempts only, so an old habit does not follow you forever. */
export function nextPractice(attempts: Practice[]): NextPractice | null {
  const recent = attempts.slice(-8);
  const last = recent.at(-1);
  if (!last) return null;
  const worst = habits(recent)[0];
  if (worst?.fell) {
    const t = TELL_TEXT[worst.tell];
    return { title: "Your weak spot: {trick}. Times you met it: {faced}. Times you fell for it: {fell}.", values: { trick: worst.name, fell: worst.fell, faced: worst.faced }, tip: t.tip, keeper: t.keeper };
  }
  const count = new Map<Mistake, number>();
  for (const a of recent) if (a.mistake && MISTAKE_TEXT[a.mistake]) count.set(a.mistake, (count.get(a.mistake) ?? 0) + 1);
  const [mistake, times] = [...count].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (mistake && times! >= 2) return { ...MISTAKE_TEXT[mistake]!, keeper: last.shopkeeperId };
  const harder: Record<ShopkeeperId, ShopkeeperId> = { friendly: "fast", fast: "stubborn", stubborn: "stubborn" };
  return { title: "No repeated mistake in your recent deals.", tip: last.shopkeeperId === "stubborn" ? "Try a lower target this time." : "Try a harder shopkeeper.", keeper: harder[last.shopkeeperId] };
}
