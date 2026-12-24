import { describe, expect, it } from "vitest";
import { createDeal, decide, MAX_ROUNDS, publicView } from "@/lib/engine/engine";
import { INTENTS, TACTICS, type BuyerMove, type DealState, type ShopkeeperId } from "@/lib/engine/types";

const KEEPERS: ShopkeeperId[] = ["friendly", "stubborn", "fast"];
const deal = (shopkeeperId: ShopkeeperId = "friendly", random = 0.5, askingPrice = 4500) =>
  createDeal({ shopkeeperId, item: "Mixer grinder", askingPrice, targetPrice: Math.floor(askingPrice * 0.8), random });
const move = (m: Partial<BuyerMove> = {}): BuyerMove => ({ intent: "offer", tactic: "none", offer: null, ...m });

/** Small seeded generator so a failure can be replayed. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("invariants over 9,000 random negotiations", () => {
  it("never breaks the floor, never raises the price, always ends", () => {
    const r = rng(20261225);
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
    const outcomes = new Set<string>();
    for (let n = 0; n < 9000; n++) {
      const asking = Math.floor(10 + r() ** 4 * 500_000);
      let s = deal(KEEPERS[n % 3], r(), asking);
      let turns = 0;
      while (s.status === "open") {
        const before = s;
        const { state, decision } = decide(s, {
          intent: pick(INTENTS),
          tactic: pick(TACTICS),
          offer: r() < 0.7 ? Math.floor(r() * asking * 1.2) : null,
          offerUnclear: r() < 0.1,
          confirms: pick(["yes", "no", null] as const),
        });
        // Plain checks: about 50,000 turns is slow through expect().
        const p = decision.price ?? NaN;
        const accepted = decision.action === "accept";
        const broken = [
          state.currentPrice > before.currentPrice && "price rose",
          state.currentPrice < before.floor && "price under floor",
          accepted && !(p >= before.floor && p <= before.currentPrice) && "bad deal price",
          state.finalPrice !== (accepted ? decision.price : null) && "bad final price",
          (decision.action === "counter" || decision.action === "hold") && p !== state.currentPrice && "price mismatch",
          ++turns > MAX_ROUNDS && "did not end",
        ].filter(Boolean);
        if (broken.length) throw new Error(`deal ${n}, turn ${turns}: ${broken.join(", ")}`);
        s = state;
      }
      outcomes.add(s.status);
    }
    expect(outcomes).toEqual(new Set(["deal", "shopkeeper_left", "buyer_left"]));
  });
});

describe("offers", () => {
  it("does not accept one rupee below the floor", () => {
    for (const k of KEEPERS) {
      let s = deal(k);
      while (s.status === "open") s = decide(s, move({ offer: s.floor - 1 })).state;
      expect(s.status).not.toBe("deal");
    }
  });

  it("never charges more than the price on the table", () => {
    expect(decide(deal(), move({ offer: 9000 })).state.finalPrice).toBe(4500);
  });

  it("counters a fair offer and then closes", () => {
    const first = decide(deal(), move({ offer: 3400 }));
    expect(first.decision.action).toBe("counter");
    expect(decide(first.state, move({ intent: "accept" })).state.finalPrice).toBe(first.state.currentPrice);
  });

  it("gives nothing for a lower second offer", () => {
    const one = decide(deal(), move({ offer: 3000 })).state;
    const two = decide(one, move({ offer: 2800 }));
    expect(two.decision.reason).toBe("went_backwards");
    expect(two.state.currentPrice).toBe(one.currentPrice);
  });

  it("rewards a reason once only", () => {
    const plain = decide(deal(), move({ offer: 3000 })).state.currentPrice;
    const reasoned = decide(deal(), move({ offer: 3000, tactic: "loyalty" })).state;
    expect(reasoned.currentPrice).toBeLessThan(plain);
    expect(reasoned.usedTactics).toEqual(["loyalty"]);
  });
});

describe("walking away", () => {
  it("is called back once with a lower price, then can leave", () => {
    const one = decide(deal(), move({ intent: "leave" }));
    expect(one.decision).toMatchObject({ action: "counter", reason: "called_back", isFinal: true });
    expect(one.state.currentPrice).toBeLessThan(4500);
    expect(decide(one.state, move({ intent: "leave" })).state.status).toBe("buyer_left");
  });

  it("shopkeeper leaves when patience runs out", () => {
    let s = deal("stubborn");
    while (s.status === "open") s = decide(s, move({ offer: 1500 })).state;
    expect(s.status).toBe("shopkeeper_left");
    expect(() => decide(s, move({ offer: 4500 }))).toThrow();
  });
});

describe("unclear amounts", () => {
  it("asks first and acts only after yes", () => {
    const ask = decide(deal(), move({ offer: 3500, offerUnclear: true }));
    expect(ask.decision).toMatchObject({ action: "clarify", price: 3500 });
    expect(ask.state.currentPrice).toBe(4500);
    const yes = decide(ask.state, move({ intent: "question", confirms: "yes" }));
    expect(yes.state.lastOffer).toBe(3500);
  });
  it("drops the amount after no", () => {
    const ask = decide(deal(), move({ offer: 3500, offerUnclear: true })).state;
    const no = decide(ask, move({ intent: "question", confirms: "no" }));
    expect(no.decision.reason).toBe("name_a_price");
    expect(no.state.lastOffer).toBeNull();
  });
  it("double-checks a very low amount", () => {
    expect(decide(deal(), move({ offer: 250 })).decision.action).toBe("clarify");
  });
});

describe("public view", () => {
  it("does not contain the floor", () => {
    const s: DealState = { ...deal(), floor: 3217 };
    expect(JSON.stringify(publicView(s))).not.toContain("3217");
    expect(Object.keys(publicView(s))).not.toContain("floor");
  });
  it("rejects invalid deals", () => {
    expect(() => deal("friendly", 0.5, 5)).toThrow();
    expect(() => createDeal({ shopkeeperId: "fast", item: "x", askingPrice: 100, targetPrice: 100, random: 0 })).toThrow();
  });
});
