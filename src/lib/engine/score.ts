import { nextOffer } from "./coach";
import { usesHindi, type Language } from "./languages";
import { formatRupees } from "./numbers";
import type { BuyerMove, DealState, Decision, Tactic, Tell } from "./types";

export interface TurnRecord {
  text: string;
  tactic: Tactic;
  offer: number | null;
  before: number;
  after: number;
  reason: Decision["reason"];
}

export function recordTurn(prev: DealState, next: DealState, move: BuyerMove, d: Decision, text: string): TurnRecord {
  return { text, tactic: move.tactic, offer: next.lastOffer !== prev.lastOffer ? next.lastOffer : null, before: prev.currentPrice, after: next.currentPrice, reason: d.reason };
}

export type Mistake = "fell_for_bluff" | "went_backwards" | "too_low" | "opened_high" | "no_reason" | "no_offer" | "none";

const MISTAKES: Record<Mistake, string> = {
  fell_for_bluff: "You agreed right after hearing \"final\", but there was still room to go lower.",
  went_backwards: "You offered less than your earlier offer. That costs trust and patience.",
  too_low: "One offer was so low that it only cost you patience.",
  opened_high: "Your first offer was already at your target, so you had no room to move.",
  no_reason: "You never gave a reason for a lower price.",
  no_offer: "You never named a price of your own.",
  none: "No big mistake this time.",
};

export interface Scorecard {
  score: number;
  parts: { price: number; reasons: number; bluffs: number; conduct: number };
  /** Pieces ordered. The prices here are then for one piece. */
  quantity?: number;
  askingPrice: number;
  targetPrice: number;
  finalPrice: number | null;
  practiceSavings: number;
  hitTarget: boolean;
  bestLine: { text: string; drop: number } | null;
  mistake: Mistake;
  mistakeText: string;
  /** A price the better line may use. Built from the user's own target. */
  betterOffer: number | null;
  betterLine: string;
  claims: { price: number; bluff: boolean; caught: boolean; tell: Tell }[];
}

/** Everything here is arithmetic on the finished deal. No model is involved. */
export function scoreDeal(s: DealState, turns: TurnRecord[], lang: Language = "hinglish"): Scorecard {
  if (s.status === "open") throw new Error("Deal is still open");
  const { askingPrice, targetPrice, finalPrice } = s;
  const saved = finalPrice === null ? 0 : askingPrice - finalPrice;
  const offers = turns.filter((t) => t.offer !== null);
  const reasons = new Set(turns.map((t) => t.tactic).filter((t) => t !== "none"));

  // A bluff is caught when the price, or the final deal, ended up lower.
  const lowest = finalPrice ?? s.currentPrice;
  // Repeating "final" at the same price is one claim.
  const claims = s.claims.filter((c, i, all) => all[i + 1]?.price !== c.price).map((c) => ({ price: c.price, bluff: c.bluff, tell: c.tell, caught: c.bluff && lowest < c.price }));
  const missed = claims.filter((c) => c.bluff && !c.caught && finalPrice !== null).length;
  const bluffs = claims.filter((c) => c.bluff).length;

  const slips = turns.filter((t) => t.reason === "went_backwards" || t.reason === "too_low").length;
  // Taking the first price earns nothing: there was no bargaining to judge.
  const bargained = turns.length > 0 && (finalPrice === null || saved > 0);
  const parts = {
    price: Math.round(60 * Math.min(1, Math.max(0, saved / (askingPrice - targetPrice)))),
    reasons: Math.min(15, reasons.size * 5),
    bluffs: bargained ? Math.round(15 * (bluffs ? 1 - missed / bluffs : 1)) : 0,
    conduct: bargained ? Math.max(0, 10 - slips * 5) : 0,
  };

  let best: Scorecard["bestLine"] = null;
  for (const t of turns) {
    const drop = t.before - t.after;
    if (drop > 0 && drop > (best?.drop ?? 0)) best = { text: t.text, drop };
  }

  const hitTarget = finalPrice !== null && finalPrice <= targetPrice;
  let mistake: Mistake = "none";
  if (!hitTarget && missed) mistake = "fell_for_bluff";
  else if (turns.some((t) => t.reason === "went_backwards")) mistake = "went_backwards";
  else if (turns.some((t) => t.reason === "too_low")) mistake = "too_low";
  else if (!offers.length) mistake = hitTarget ? "none" : "no_offer";
  else if (!hitTarget && offers[0].offer! >= targetPrice) mistake = "opened_high";
  else if (!reasons.size) mistake = "no_reason";

  const opening = nextOffer({ currentPrice: askingPrice, targetPrice, lastOffer: null, usedTactics: [], quantity: s.quantity });
  const betterOffer = mistake === "none" ? null : mistake === "fell_for_bluff" ? targetPrice : opening;
  const p = betterOffer === null ? "" : formatRupees(betterOffer);
  const betterLine: Record<Mistake, string> = usesHindi(lang) ? {
    fell_for_bluff: `Final तो ठीक है, पर ${p} में दे दीजिए, अभी payment कर देंगे।`,
    went_backwards: `हमारा भाव ${p} है। अब आप बताइए, कितना कम करेंगे?`,
    too_low: `${p} से शुरू करते हैं, आप भी थोड़ा कम कीजिए।`,
    opened_high: `${p} में दे दीजिए, अभी ले जाएँगे।`,
    no_reason: `अभी payment कर देंगे, ${p} में दे दीजिए।`,
    no_offer: `${p} में दे दीजिए। इसमें हो जाएगा?`,
    none: "आपका भाव थोड़ा ज़्यादा है, best price बताइए।",
  } : {
    fell_for_bluff: `I understand, but please give it for ${p}. I will pay right now.`,
    went_backwards: `My price is ${p}. Now tell me, how much can you reduce?`,
    too_low: `Let us start from ${p}. Please reduce your price a little too.`,
    opened_high: `Please give it for ${p} and I will take it now.`,
    no_reason: `I will pay right now. Please give it for ${p}.`,
    no_offer: `Please give it for ${p}. Is that possible?`,
    none: "Your price is a little high. What is your best price?",
  };

  return {
    score: parts.price + parts.reasons + parts.bluffs + parts.conduct,
    parts, ...(s.quantity && { quantity: s.quantity }), askingPrice, targetPrice, finalPrice, practiceSavings: saved, hitTarget,
    bestLine: best, mistake, mistakeText: MISTAKES[mistake], betterOffer, betterLine: betterLine[mistake], claims,
  };
}
