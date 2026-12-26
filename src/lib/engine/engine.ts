import { SHOPKEEPERS } from "./shopkeepers";
import { isRate, MAX_PIECES, MIN_PIECES, rateStep, squeeze } from "./supply";
import type { BuyerMove, DealState, Decision, ShopkeeperId } from "./types";

export const MAX_ROUNDS = 14;
export const MIN_PRICE = 10;
export const MAX_PRICE = 10_000_000;

/** An offer under this share of the current price is checked before it counts. */
const SUSPICIOUS_SHARE = 0.25;

/** Nobody loses a sale over the last 2% of the asking price. */
const CLOSE_ENOUGH = 0.02;

/** Game setting: how often pressure goes with a bluff, and with a real limit. */
const PRESSURE_IF_BLUFF = 0.85;
const PRESSURE_IF_REAL = 0.2;

/**
 * With less than this share left, the next concession is the last one. It decides how often a "final"
 * is honest: at 0.08 85% of them were bluffs, at 0.11 62% (npm run eval:finals).
 */
const LAST_STEP = 0.11;
/** "Final" on her very first reply is rare. The bluff rate is multiplied by this. */
const FIRST_REPLY = 0.1;

export interface NewDeal {
  shopkeeperId: ShopkeeperId;
  item: string;
  quantity?: number;
  askingPrice: number;
  targetPrice: number;
  /** 0..1. Injected so tests and simulations are reproducible. */
  random: number;
}

export function createDeal(d: NewDeal): DealState {
  const { askingPrice, targetPrice, quantity } = d;
  if (quantity !== undefined) {
    if (!Number.isInteger(quantity) || quantity < MIN_PIECES || quantity > MAX_PIECES) throw new RangeError("Quantity is out of range");
    if (!isRate(askingPrice) || !isRate(targetPrice)) throw new RangeError("Rate is out of range");
  } else   if (!Number.isInteger(askingPrice) || askingPrice < MIN_PRICE || askingPrice > MAX_PRICE) {
    throw new RangeError("Asking price is out of range");
  }
  if ((quantity === undefined && !Number.isInteger(targetPrice)) || targetPrice < 1 || targetPrice >= askingPrice) {
    throw new RangeError("Target must be below the asking price");
  }
  const keeper = SHOPKEEPERS[d.shopkeeperId];
  const [lo, hi] = keeper.floorRange;
  const share = 1 - (1 - (lo + (hi - lo) * Math.min(1, Math.max(0, d.random)))) * squeeze(quantity);
  const step = quantity ? rateStep(askingPrice) : 1;
  return {
    shopkeeperId: d.shopkeeperId,
    item: d.item,
    ...(quantity !== undefined && { quantity }),
    askingPrice,
    targetPrice,
    seed: Math.floor(d.random * 0x7fffffff),
    claims: [],
    floor: Math.min(askingPrice, Math.ceil((askingPrice * share) / step) * step),
    currentPrice: askingPrice,
    patience: keeper.patience,
    round: 0,
    concessions: [],
    usedTactics: [],
    lastOffer: null,
    pendingOffer: null,
    calledBack: false,
    status: "open",
    finalPrice: null,
  };
}

/** Repeatable 0..1 value for this deal and round. */
function chance(seed: number, round: number): number {
  let t = (seed + Math.imul(round + 1, 0x6d2b79f5)) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Shopkeepers speak in round figures. Rounds up, so it can never cross the floor. */
function roundUp(price: number, { askingPrice: asking, quantity }: DealState): number {
  const step = quantity ? rateStep(asking) : asking >= 50_000 ? 500 : asking >= 5_000 ? 100 : asking >= 1_000 ? 50 : asking >= 200 ? 10 : 1;
  return Math.ceil(price / step) * step;
}

/** The price the shopkeeper would name next. Always within [floor, currentPrice]. */
function nextPrice(s: DealState, boost: number, offer: number | null): number {
  const keeper = SHOPKEEPERS[s.shopkeeperId];
  const bottom = Math.max(s.floor, offer ?? 0);
  const gap = s.currentPrice - bottom;
  if (gap <= 0) return s.currentPrice;
  const left = s.currentPrice - s.floor;
  if (s.concessions.length > 0 && left <= s.askingPrice * LAST_STEP * squeeze(s.quantity)) return Math.min(s.currentPrice, roundUp(bottom, s));
  const share = Math.min(0.9, keeper.concession * keeper.decay ** s.concessions.length * boost);
  const price = Math.min(s.currentPrice, Math.max(s.floor, roundUp(s.currentPrice - gap * share, s)));
  // On a small rate, rounding would swallow the whole concession and make them say "final" with room left.
  const step = s.quantity ? rateStep(s.askingPrice) : 0;
  return step && gap >= step ? Math.min(price, s.currentPrice - step) : price;
}

/**
 * Decide the shopkeeper's move. Pure and deterministic: no model output can
 * set a price here, it can only describe what the buyer said.
 */
export function decide(prev: DealState, input: BuyerMove): { state: DealState; decision: Decision } {
  if (prev.status !== "open") throw new Error("This deal is already closed");

  const keeper = SHOPKEEPERS[prev.shopkeeperId];
  const s: DealState = {
    ...prev,
    concessions: [...prev.concessions],
    usedTactics: [...prev.usedTactics],
    claims: [...prev.claims],
    round: prev.round + 1,
    pendingOffer: null,
  };
  const done = (d: Partial<Decision> & Pick<Decision, "action" | "reason">) => {
    const decision: Decision = { price: null, isFinal: false, tell: null, ...d };
    if ((d.action === "counter" || d.action === "hold") && d.reason !== "small_talk") {
      const hasRoom = s.currentPrice - s.floor > s.askingPrice * CLOSE_ENOUGH * squeeze(s.quantity);
      // Every deal that lasts two concessions contains at least one "final".
      const due = s.claims.length === 0 && s.concessions.length >= 2;
      const bluffs = d.reason === "conceded" && (due || chance(s.seed, s.round) < keeper.bluffRate * (s.round === 1 ? FIRST_REPLY : 1));
      decision.isFinal ||= !hasRoom || d.reason === "at_limit" || bluffs;
      if (decision.isFinal) {
        const pressed = chance(s.seed ^ 0x5bd1e995, s.round) < (hasRoom ? PRESSURE_IF_BLUFF : PRESSURE_IF_REAL);
        decision.tell = pressed ? keeper.habit : "calm";
        s.claims.push({ round: s.round, price: s.currentPrice, bluff: hasRoom, tell: decision.tell });
      }
    } else decision.isFinal = false;
    return { state: s, decision };
  };
  const close = (price: number, reason: "met_price" | "good_offer") => {
    s.status = "deal";
    s.finalPrice = price;
    s.currentPrice = price;
    return done({ action: "accept", price, reason });
  };
  const leave = (reason: "out_of_patience" | "out_of_rounds") => {
    s.status = "shopkeeper_left";
    return done({ action: "walk_away", reason });
  };

  const move = { ...input };
  let confirmed = false;
  if (prev.pendingOffer !== null) {
    if (move.confirms === "yes" && (move.offer === null || move.offer === prev.pendingOffer)) {
      move.intent = "offer";
      move.offer = prev.pendingOffer;
      move.offerUnclear = false;
      confirmed = true;
    } else if (move.offer !== null && move.offer === prev.pendingOffer) {
      confirmed = true;
    } else if (move.confirms === "no" && move.offer === null && move.intent !== "leave") {
      return s.round >= MAX_ROUNDS ? leave("out_of_rounds") : done({ action: "hold", price: s.currentPrice, reason: "name_a_price" });
    }
  }

  const offer = move.offer !== null && Number.isFinite(move.offer) && move.offer > 0 ? (s.quantity ? Math.floor(move.offer * 2) / 2 : Math.floor(move.offer)) : null;

  if (move.intent === "leave") {
    const last = nextPrice(s, 1.5, null);
    if (!s.calledBack && s.patience > 1 && s.round < MAX_ROUNDS && last < s.currentPrice) {
      s.calledBack = true;
      s.concessions.push(s.currentPrice - last);
      s.currentPrice = last;
      return done({ action: "counter", price: last, reason: "called_back", isFinal: true });
    }
    s.status = "buyer_left";
    return done({ action: "buyer_left", reason: "buyer_walked" });
  }

  if (move.intent === "accept" && offer === null && !move.offerUnclear) return close(s.currentPrice, "met_price");

  if (offer !== null || move.offerUnclear) {
    const doubtful = move.offerUnclear || (offer !== null && offer < s.currentPrice * SUSPICIOUS_SHARE);
    if (doubtful && !confirmed) {
      if (s.round >= MAX_ROUNDS) return leave("out_of_rounds");
      s.pendingOffer = offer;
      return done({ action: "clarify", price: offer, reason: "confirm_amount" });
    }
  }

  // The buyer never pays more than the price on the table.
  if (offer !== null && offer >= s.currentPrice) return close(s.currentPrice, "met_price");

  const newTactic = move.tactic !== "none" && !s.usedTactics.includes(move.tactic);
  if (newTactic) s.usedTactics.push(move.tactic);
  let boost = newTactic ? (keeper.favourites.includes(move.tactic) ? 1.6 : 1.25) : 1;

  if (offer !== null) {
    const backwards = prev.lastOffer !== null && offer < prev.lastOffer;
    const repeated = prev.lastOffer !== null && offer === prev.lastOffer;
    const insulting = offer < s.currentPrice * (1 - 0.5 * squeeze(s.quantity));
    s.lastOffer = offer;

    const next = nextPrice(s, boost, offer);
    const near = s.currentPrice - offer <= s.askingPrice * CLOSE_ENOUGH * squeeze(s.quantity);
    if (!backwards && offer >= s.floor && (offer >= next || near)) return close(offer, "good_offer");

    s.patience -= insulting || backwards ? 2 : 1;
    if (s.patience <= 0) return leave("out_of_patience");
    if (s.round >= MAX_ROUNDS) return leave("out_of_rounds");
    const isFinal = s.patience === 1 || s.round === MAX_ROUNDS - 1;

    if (backwards) return done({ action: "hold", price: s.currentPrice, reason: "went_backwards", isFinal });
    if (insulting && !newTactic) return done({ action: "hold", price: s.currentPrice, reason: "too_low", isFinal });
    if (repeated) boost *= 0.5;

    const price = nextPrice(s, boost, offer);
    if (offer >= s.floor && offer >= price) return close(offer, "good_offer");
    if (price >= s.currentPrice) return done({ action: "hold", price: s.currentPrice, reason: "at_limit", isFinal });
    s.concessions.push(s.currentPrice - price);
    s.currentPrice = price;
    return done({ action: "counter", price, reason: "conceded", isFinal });
  }

  // "One rupee less": give what was asked, but never more than a normal step down.
  if (s.quantity && move.takeOff) {
    s.patience -= 1;
    if (s.patience <= 0) return leave("out_of_patience");
    if (s.round >= MAX_ROUNDS) return leave("out_of_rounds");
    const last = s.patience === 1 || s.round === MAX_ROUNDS - 1;
    const price = Math.max(s.currentPrice - move.takeOff, nextPrice(s, boost, null));
    if (price >= s.currentPrice) return done({ action: "hold", price: s.currentPrice, reason: "at_limit", isFinal: last });
    s.concessions.push(s.currentPrice - price);
    s.currentPrice = price;
    return done({ action: "counter", price, reason: "conceded", isFinal: last });
  }

  if (move.intent === "off_topic" || (move.intent === "ask_discount" && !newTactic)) s.patience -= 1;
  if (s.patience <= 0) return leave("out_of_patience");
  if (s.round >= MAX_ROUNDS) return leave("out_of_rounds");
  const isFinal = s.patience === 1 || s.round === MAX_ROUNDS - 1;

  // A good reason, or the first plain request, earns a small move.
  if (newTactic || (move.intent === "ask_discount" && s.concessions.length === 0)) {
    const price = nextPrice(s, boost * 0.6, null);
    if (price < s.currentPrice) {
      s.concessions.push(s.currentPrice - price);
      s.currentPrice = price;
      return done({ action: "counter", price, reason: "conceded", isFinal });
    }
    return done({ action: "hold", price: s.currentPrice, reason: "at_limit", isFinal });
  }
  if (move.intent === "ask_discount" || move.intent === "offer") {
    return done({ action: "hold", price: s.currentPrice, reason: "name_a_price", isFinal });
  }
  return done({ action: "hold", price: s.currentPrice, reason: "small_talk", isFinal });
}

/** What the browser is allowed to see. Built field by field so the floor cannot slip in. */
export function publicView(s: DealState) {
  const keeper = SHOPKEEPERS[s.shopkeeperId];
  return {
    shopkeeperId: s.shopkeeperId,
    shopkeeperName: keeper.name,
    item: s.item,
    quantity: s.quantity ?? null,
    askingPrice: s.askingPrice,
    targetPrice: s.targetPrice,
    currentPrice: s.currentPrice,
    patience: Math.max(0, s.patience),
    maxPatience: keeper.patience,
    round: s.round,
    maxRounds: MAX_ROUNDS,
    status: s.status,
    lastOffer: s.lastOffer,
    usedTactics: s.usedTactics,
    timesSaidFinal: s.claims.length,
    /** The truth about each "final" is shown only after the deal closes. */
    claims: s.status === "open" ? null : s.claims,
    finalPrice: s.finalPrice,
    practiceSavings: s.finalPrice === null ? null : s.askingPrice - s.finalPrice,
  };
}
export type PublicView = ReturnType<typeof publicView>;
