import { describe, expect, it } from "vitest";
import { bluffChance, finalFacts } from "@/lib/engine/bluff";
import { createDeal, decide } from "@/lib/engine/engine";

const at = (price: number) => ({ shopkeeperId: "friendly" as const, askingPrice: 4500, price });

describe("bluff meter", () => {
  it("doubts an early final and believes one after a long way down", () => {
    expect(bluffChance(at(4150), 0.9)).toBeGreaterThan(0.8);
    expect(bluffChance(at(3250), 0.1)).toBeLessThan(0.2);
  });
  it("goes up with pressure, and down as the price falls", () => {
    expect(bluffChance(at(3700), 0.95)).toBeGreaterThan(bluffChance(at(3700), 0.05));
    expect(bluffChance(at(3900), 0.5)).toBeGreaterThan(bluffChance(at(3500), 0.5));
  });
  it("is never fully sure", () => {
    expect(bluffChance(at(4500), 1)).toBeLessThanOrEqual(0.97);
    expect(bluffChance(at(1000), 0)).toBeGreaterThanOrEqual(0.03);
  });
  it("uses only what the buyer can see, and only when she said final", () => {
    let d = createDeal({ shopkeeperId: "friendly", item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, random: 0.5 });
    expect(finalFacts(d)).toBeNull();
    for (const offer of [3300, 3350, 3400, 3450]) {
      if (d.status !== "open") break;
      d = decide(d, { intent: "offer", tactic: "none", offer }).state;
      const f = finalFacts(d);
      expect(f !== null).toBe(d.claims.at(-1)?.round === d.round);
      if (f) expect(Object.keys(f).sort()).toEqual(["askingPrice", "price", "shopkeeperId"]);
    }
  });
});
