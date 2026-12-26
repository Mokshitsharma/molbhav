import { describe, expect, it } from "vitest";
import { bluffChance, finalFacts } from "@/lib/engine/bluff";
import { dealFrom, makeChallenge, publicChallenge } from "@/lib/engine/challenge";
import { hint, nextOffer } from "@/lib/engine/coach";
import { createDeal, decide, publicView } from "@/lib/engine/engine";
import { heuristicIntent, toMove, understand } from "@/lib/engine/interpret";
import { formatRupees, parseAmounts } from "@/lib/engine/numbers";
import { checkReply, openingLine } from "@/lib/engine/reply";
import { scoreDeal } from "@/lib/engine/score";

const deal = (random = 0.5, over = {}) => createDeal({ shopkeeperId: "stubborn", item: "Biscuit packets", quantity: 500, askingPrice: 120, targetPrice: 112, random, ...over });
const at = (currentPrice: number, quantity = 500) => ({ currentPrice, pendingOffer: null, quantity });
const offer = (text: string, ctx: Parameters<typeof toMove>[2] = at(120)) => toMove(text, heuristicIntent(text), ctx);

describe("stock deal: what the shop owner said", () => {
  it.each([["एक रुपया कम कर दीजिए", 1], ["ek rupaya kam karo", 1], ["Please reduce it by 1 rupee.", 1], ["₹2 कम कीजिए", 2], ["50 पैसे कम कर दो", 0.5], ["पचास पैसे कम", 0.5]])("%s asks for that much less, and is not an offer", (t, takeOff) => {
    expect(offer(t)).toMatchObject({ intent: "ask_discount", offer: null, takeOff });
    expect(offer(t).offerUnclear).toBeFalsy();
  });
  it.each([["112 में दीजिए", 112], ["500 piece ले रहे हैं, 112 लगाइए", 112], ["112 रुपये 50 पैसे", 112.5], ["I can do 112.50", 112.5]])("hears the rate in: %s", (t, rate) => {
    expect(offer(t)).toMatchObject({ offer: rate });
  });
  it("hears 18.50 in साढ़े अठारह for a small packet", () => {
    expect(offer("साढ़े अठारह में दे दीजिए", at(20))).toMatchObject({ offer: 18.5 });
  });
  it("leaves a normal shop as it was", () => {
    expect(offer("एक रुपया कम कर दीजिए", { currentPrice: 4500, pendingOffer: null }).takeOff).toBeUndefined();
  });
  it("asks when the two hearings of a small rate differ", () => {
    const raw = { intent: "offer" as const, tactic: "none" as const, offer: 18 };
    expect(understand("18", "16 rupees", raw, at(20)).offerUnclear).toBe(true);
  });
});

describe("stock deal: prices", () => {
  it("moves in single rupees, or 50 paise under ₹100, and never below the secret rate", () => {
    for (const [asking, target, step] of [[120, 112, 1], [20, 18.5, 0.5]] as const) for (let i = 0; i < 60; i++) {
      let d = deal(i / 60, { askingPrice: asking, targetPrice: target, shopkeeperId: (["friendly", "stubborn", "fast"] as const)[i % 3] });
      while (d.status === "open") {
        const before = d.currentPrice;
        d = decide(d, { intent: "offer", tactic: "none", offer: nextOffer(d) }).state;
        expect((d.currentPrice / step) % 1).toBe(0);
        expect(d.currentPrice).toBeGreaterThanOrEqual(d.floor);
        expect(d.currentPrice).toBeLessThanOrEqual(before);
      }
    }
  });
  it("gives one rupee when asked for one, and an offer after that is not a step back", () => {
    let d = decide(deal(), { intent: "offer", tactic: "none", offer: 110 }).state;
    const before = d.currentPrice;
    const asked = decide(d, { intent: "ask_discount", tactic: "none", offer: null, takeOff: 1 });
    expect(asked.decision).toMatchObject({ action: "counter", price: before - 1 });
    d = asked.state;
    expect(d.status).toBe("open");
    expect(decide(d, { intent: "offer", tactic: "none", offer: 111 }).decision.reason).not.toBe("went_backwards");
  });
  it("never gives more than a normal step, and never goes below the secret rate, however often it is asked", () => {
    for (let i = 0; i < 40; i++) {
      let d = deal(i / 40);
      while (d.status === "open") { d = decide(d, { intent: "ask_discount", tactic: "none", offer: null, takeOff: 20 }).state; expect(d.currentPrice).toBeGreaterThanOrEqual(d.floor); }
      expect(120 - deal(i / 40).floor).toBeGreaterThan(0);
    }
    expect(120 - decide(deal(), { intent: "ask_discount", tactic: "none", offer: null, takeOff: 20 }).state.currentPrice).toBeLessThan(6);
  });
  it("moves at least one step while there is room, so rounding never fakes a final", () => {
    const d = deal(0.2, { askingPrice: 20, targetPrice: 18.5 });
    expect(decide(d, { intent: "offer", tactic: "none", offer: 18 }).state.currentPrice).toBeLessThanOrEqual(19.5);
  });
  it("rejects a bad quantity or a rate in odd paise", () => {
    expect(() => deal(0.5, { quantity: 0 })).toThrow();
    expect(() => deal(0.5, { quantity: 2.5 })).toThrow();
    expect(() => deal(0.5, { targetPrice: 111.3 })).toThrow();
  });
  it("shows paise only when there are some", () => {
    expect([formatRupees(18.5), formatRupees(18), formatRupees(4500)]).toEqual(["₹18.50", "₹18", "₹4,500"]);
    expect(parseAmounts("₹18.50 per piece", { strict: true })[0].value).toBe(18.5);
  });
  it("checks a reply to the paisa", () => {
    const d = { action: "counter" as const, price: 18.5, isFinal: false, tell: null, reason: "conceded" as const };
    expect(checkReply("ठीक है, ₹18.50 में दे दूँगा। बोलिए?", d, "stubborn").ok).toBe(true);
    expect(checkReply("ठीक है, ₹18 में दे दूँगा। बोलिए?", d, "stubborn").ok).toBe(false);
    expect(checkReply("ठीक है, ₹18.50 दूँगा।", d, "stubborn")).toMatchObject({ why: "pays_the_buyer" });
  });
  it("opens with the pieces and the rate", () => {
    for (const lang of ["hinglish", "en"] as const) { const l = openingLine("stubborn", 120, lang, 500); expect(l).toContain("500"); expect(l).toContain("₹120"); }
  });
  it("hints with the whole lot as the reason, never above the target", () => {
    const h = hint({ currentPrice: 118, targetPrice: 112, lastOffer: 110, usedTactics: [], quantity: 500 }, 0.8, "en");
    expect(h.line).toContain("whole lot");
    expect(h.offer!).toBeLessThanOrEqual(112);
    expect(h.offer!).toBeGreaterThan(110);
  });
});

describe("stock deal: the rest of the app", () => {
  it("keeps the pieces in the screen, the scorecard and a friend's link", () => {
    let d = deal();
    d = decide(d, { intent: "accept", tactic: "none", offer: null }).state;
    expect(publicView(d).quantity).toBe(500);
    const card = scoreDeal(d, []);
    expect(card.quantity).toBe(500);
    const c = makeChallenge(d, { finalPrice: 120, score: 1, bluffs: 0, caught: 0 });
    expect(publicChallenge(c)).toMatchObject({ quantity: 500 });
    expect(publicChallenge(c)).not.toHaveProperty("floor");
    expect(dealFrom(c)).toMatchObject({ quantity: 500, floor: d.floor });
  });
  it("lets the bluff meter believe a final after a normal company drop", () => {
    const late = { ...deal(), round: 1, claims: [{ round: 1, price: 108, bluff: false, tell: "calm" as const }] };
    const early = { ...deal(), round: 1, claims: [{ round: 1, price: 118, bluff: true, tell: "calm" as const }] };
    expect(bluffChance(finalFacts(late)!, 0.1)).toBeLessThan(0.4);
    expect(bluffChance(finalFacts(early)!, 0.9)).toBeGreaterThan(0.7);
  });
});
