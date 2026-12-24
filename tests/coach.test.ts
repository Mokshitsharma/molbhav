import { describe, expect, it } from "vitest";
import { hint, nextOffer } from "@/lib/engine/coach";
import { createDeal, decide, publicView } from "@/lib/engine/engine";
import { checkReply, LANGUAGES, templateReply } from "@/lib/engine/reply";
import { recordTurn, scoreDeal, type TurnRecord } from "@/lib/engine/score";
import { TELLS, type BuyerMove, type DealState, type Decision, type ShopkeeperId } from "@/lib/engine/types";

const start = (random: number, shopkeeperId: ShopkeeperId = "stubborn") =>
  createDeal({ shopkeeperId, item: "Mixer", askingPrice: 4500, targetPrice: 3600, random });
const offer = (o: number, m: Partial<BuyerMove> = {}): BuyerMove => ({ intent: "offer", tactic: "none", offer: o, ...m });
function play(s: DealState, moves: BuyerMove[]) {
  const turns: TurnRecord[] = [];
  for (const m of moves) {
    if (s.status !== "open") break;
    const { state, decision } = decide(s, m);
    turns.push(recordTurn(s, state, m, decision, `line ${turns.length + 1}`));
    s = state;
  }
  return { s, turns };
}

describe("final-price claims", () => {
  it("records the truth about every claim, and repeats exactly for one seed", () => {
    let bluffs = 0, real = 0;
    for (let i = 0; i < 300; i++) {
      const moves = [3000, 3100, 3200, 3300, 3400, 3500].map((o) => offer(o));
      const a = play(start(i / 300), moves).s;
      expect(play(start(i / 300), moves).s).toEqual(a);
      for (const c of a.claims) {
        expect(c.bluff).toBe(c.price - a.floor > 90);
        if (c.bluff) bluffs++; else real++;
      }
    }
    expect(bluffs).toBeGreaterThan(50);
    expect(real).toBeGreaterThan(50);
  });

  it("hides the truth until the deal closes", () => {
    const { s } = play(start(0.5), [3000, 3100, 3200, 3300, 3400].map((o) => offer(o)));
    expect(s.claims.length).toBeGreaterThan(0);
    expect(publicView({ ...s, status: "open" }).claims).toBeNull();
    expect(publicView({ ...s, status: "buyer_left" }).claims).toEqual(s.claims);
  });

  it("lets the reply say 'final' only when the engine does", () => {
    const d: Decision = { action: "counter", price: 4100, isFinal: false, tell: null, reason: "conceded" };
    expect(checkReply("आखिरी भाव ₹4,100 है।", d)).toEqual({ ok: false, why: "unplanned_final" });
    expect(checkReply("₹4,100 कर देती हूँ।", { ...d, isFinal: true })).toEqual({ ok: false, why: "missing_final" });
    for (const tell of TELLS) for (const lang of LANGUAGES) for (const reason of ["conceded", "called_back", "at_limit", "too_low", "went_backwards", "name_a_price"] as const) {
      const f: Decision = { ...d, isFinal: true, reason, tell };
      expect(checkReply(templateReply(f, lang), f)).toEqual({ ok: true });
    }
  });

  it("keeps each shopkeeper's grammar", () => {
    const d: Decision = { action: "counter", price: 4100, isFinal: false, tell: null, reason: "conceded" };
    expect(checkReply("₹4,100 में दे दूंगा।", d, "friendly")).toEqual({ ok: false, why: "wrong_gender" });
    expect(checkReply("₹4,100 में दे दूँगी।", d, "friendly")).toEqual({ ok: true });
    expect(checkReply("₹4,100 में दे दूँगा।", d, "stubborn")).toEqual({ ok: true });
  });
});

describe("coach", () => {
  it("never suggests more than the target", () => {
    for (let last = 1; last <= 5000; last += 37) {
      expect(nextOffer({ currentPrice: 4400, targetPrice: 3600, lastOffer: last, usedTactics: [] })).toBeLessThanOrEqual(3600);
    }
  });
  it("uses the estimate for strategy, not for prices", () => {
    const at = { currentPrice: 4000, targetPrice: 3600, lastOffer: 3600, usedTactics: [] };
    expect(hint(at, 0.9)).toMatchObject({ move: "push", offer: 3600 });
    expect(hint(at, 0.1).move).toBe("decide");
    expect(hint({ ...at, currentPrice: 3550 }, 0.9).move).toBe("take_it");
  });
});

describe("scorecard", () => {
  it("spots a deal closed on a bluff", () => {
    const s: DealState = { ...start(0.5), status: "deal", finalPrice: 4200, currentPrice: 4200, claims: [{ round: 2, price: 4200, bluff: true, tell: "loss" }] };
    const card = scoreDeal(s, [{ text: "ठीक है", tactic: "none", offer: null, before: 4200, after: 4200, reason: "met_price" }]);
    expect(card).toMatchObject({ mistake: "fell_for_bluff", practiceSavings: 300, hitTarget: false, betterOffer: 3600 });
    expect(card.claims[0].caught).toBe(false);
    expect(card.parts.bluffs).toBe(0);
  });
  it("gives credit for catching one", () => {
    const s: DealState = { ...start(0.5), status: "deal", finalPrice: 3600, currentPrice: 3600, claims: [{ round: 2, price: 4200, bluff: true, tell: "loss" }] };
    const card = scoreDeal(s, [{ text: "cash", tactic: "cash", offer: 3600, before: 4200, after: 3600, reason: "good_offer" }]);
    expect(card.claims[0].caught).toBe(true);
    expect(card).toMatchObject({ hitTarget: true, mistake: "none", bestLine: { text: "cash", drop: 600 } });
    expect(card.parts).toEqual({ price: 60, reasons: 5, bluffs: 15, conduct: 10 });
  });
  it("stays within 0 to 100 and never prints the floor", () => {
    for (let i = 0; i < 400; i++) {
      const base = [2000, 2900, 2800, 3300, 3500, 3700].map((o, k) => offer(o + (i % 7) * 40, { tactic: k % 2 ? "cash" : "none" }));
      const { s, turns } = play(start(i / 400, (["friendly", "stubborn", "fast"] as const)[i % 3]), base);
      const closed: DealState = s.status === "open" ? { ...s, status: "buyer_left" } : s;
      const card = scoreDeal(closed, turns);
      expect(card.score).toBeGreaterThanOrEqual(0);
      expect(card.score).toBeLessThanOrEqual(100);
      expect(card).not.toHaveProperty("floor");
      expect(card.practiceSavings).toBe(s.finalPrice === null ? 0 : 4500 - s.finalPrice);
    }
  });
});

describe("every real negotiation meets a 'final'", () => {
  it("claims by the second concession", () => {
    for (let i = 0; i < 300; i++) {
      const { s } = play(start(i / 300, (["friendly", "stubborn", "fast"] as const)[i % 3]), [2700, 2800, 2900].map((o) => offer(o)));
      if (s.concessions.length >= 2) expect(s.claims.length).toBeGreaterThan(0);
    }
  });
  it("gives no points for accepting the first price", () => {
    const { s, turns } = play(start(0.5), [{ intent: "accept", tactic: "none", offer: null }]);
    expect(scoreDeal(s, turns).score).toBe(0);
  });
  it("counts a repeated final at one price once", () => {
    const { s, turns } = play(start(0.5), [{ intent: "accept", tactic: "none", offer: null }]);
    const c = { round: 1, price: 4000, bluff: true, tell: "calm" as const };
    expect(scoreDeal({ ...s, claims: [{ ...c, price: 4200 }, c, { ...c, round: 2 }] }, turns).claims.map((x) => x.price)).toEqual([4200, 4000]);
  });
});
