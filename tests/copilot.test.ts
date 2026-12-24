import { describe, expect, it } from "vitest";
import { copilotMove, heardPrice, honestLine, type CopilotState } from "@/lib/engine/copilot";
import { parseAmounts } from "@/lib/engine/numbers";

const base: CopilotState = { item: "Fan", quoted: 4500, target: 3600, max: 3900, current: 4500, lastOffer: null, suggested: null, heard: [], openers: 0 };

describe("live copilot", () => {
  it("never goes above the maximum, or above the seller's price", () => {
    for (let q = 100; q < 60_000; q += 733) for (const t of [0.5, 0.8, 0.95]) for (const m of [0, 0.5, 1]) for (const c of [0.6, 0.85, 1]) for (const l of [null, 0.4, 0.8, 0.9, 1]) {
      const target = Math.floor(q * t), max = Math.floor(target + (q - target) * m), current = Math.ceil(q * c);
      const s = { ...base, quoted: q, target, max, current, lastOffer: l === null ? null : Math.floor(max * l) };
      const mv = copilotMove(s);
      if (mv.price !== null) {
        // Plain checks: expect() is slow over this many cases.
        const spoken = parseAmounts(mv.line, { strict: true }).map((a) => a.value);
        if (mv.price > max || mv.price > current || spoken.length !== 1 || spoken[0] !== mv.price) throw new Error(JSON.stringify({ s, mv }));
      }
    }
  });
  it("accepts at target, and walks when the price stays above the maximum", () => {
    expect(copilotMove({ ...base, current: 3500 }).action).toBe("accept");
    expect(copilotMove({ ...base, current: 4200, lastOffer: 3900 }).action).toBe("walk");
  });
  it("blocks false limits and invented quotes", () => {
    const mv = copilotMove(base);
    expect(honestLine("भैया, ₹3,100 दे देंगे, बस इतना ही हो सकता है।", mv, 3900)).toBe(false);
    expect(honestLine("दूसरी दुकान पर ₹3,100 में है।", mv, 3900)).toBe(false);
    for (let i = 0; i < 3; i++) {
      const m = copilotMove({ ...base, openers: i });
      expect(honestLine(m.line, m, 3900)).toBe(true);
    }
  });
  it("hears one clear price and asks when unsure", () => {
    expect(heardPrice("चलो 4200 दे दो, final है", base)).toBe(4200);
    expect(heardPrice("इससे कम नहीं होगा भैया", base)).toBeNull();
    expect(heardPrice("4500 का है, 4200 कर दूँगा", base)).toBe("unclear");
    expect(heardPrice("saadhe teen", base)).toBe("unclear");
    expect(heardPrice("42 lakh", base)).toBe("unclear");
  });
});
