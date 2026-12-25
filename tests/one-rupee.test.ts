import { describe, expect, it } from "vitest";
import { copilotMove, heardPrice, honestLine, type CopilotState } from "@/lib/engine/copilot";

const at = { current: 4500, quoted: 4500 };

describe("shop help: what the seller said", () => {
  it.each(["देखिए, 4000 से 1 रुपया कम नहीं होगा।", "देखिए, चार हज़ार से एक रुपया कम नहीं होगा।", "4000 se ek rupaya bhi kam nahi hoga", "Look, not one rupee less than 4,000.", "₹4,000 से एक रुपया भी कम नहीं"])("hears 4,000 in: %s", (t) => {
    expect(heardPrice(t, at)).toBe(4000);
  });
  it.each(["4000 में 100 रुपये कम कर दूँगा", "4000 या 3800", "₹4,000 से ₹1,000 कम"])("still asks when two prices are named: %s", (t) => {
    expect(heardPrice(t, at)).toBe("unclear");
  });
});

describe("shop help: honest lines", () => {
  const s: CopilotState = { item: "Mixer", quoted: 4500, target: 3600, max: 3900, current: 4000, lastOffer: null, suggested: null, heard: [], openers: 0 };
  it("never calls an offer final while there is still room below the maximum", () => {
    const move = copilotMove(s);
    expect(honestLine("चलिए, ₹3,350 में दे दीजिए, ये final कर देते हैं।", move, s.max)).toBe(false);
    expect(honestLine("₹3,350, यह फाइनल है।", move, s.max)).toBe(false);
  });
  it("keeps its own backup lines honest too", () => {
    for (const lang of ["hinglish", "en"] as const) for (let openers = 0; openers < 3; openers++) for (const lastOffer of [null, 3300, 3600, 3750, 3900]) {
      const m = copilotMove({ ...s, lang, openers, lastOffer });
      if (m.price !== null) expect(honestLine(m.line, m, s.max), m.line).toBe(true);
    }
  });
});
