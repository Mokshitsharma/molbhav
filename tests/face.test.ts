import { describe, expect, it } from "vitest";
import { dealFace, revealFace } from "@/lib/client/face";

describe("the shopkeeper's face", () => {
  it("reacts to a final, a lower price and the end of the deal", () => {
    expect(dealFace({ status: "open" })).toBe("calm");
    expect(dealFace({ status: "open", final: true })).toBe("firm");
    expect(dealFace({ status: "open", dropped: true })).toBe("soft");
    expect(dealFace({ status: "open", final: true, dropped: true })).toBe("firm");
    expect(dealFace({ status: "deal", final: true })).toBe("happy");
    expect(dealFace({ status: "buyer_left" })).toBe("sorry");
    expect(dealFace({ status: "shopkeeper_left" })).toBe("sorry");
  });
  it("looks sly in a live deal only when a replay already named the bluff", () => {
    expect(dealFace({ status: "open", final: true, knownBluff: true })).toBe("sly");
  });
  it("shows the truth on the scorecard", () => {
    expect(revealFace([{ bluff: true, caught: true }, { bluff: false, caught: false }], 3700)).toBe("caught");
    expect(revealFace([{ bluff: true, caught: true }, { bluff: true, caught: false }], 3700)).toBe("sly");
    expect(revealFace([{ bluff: false, caught: false }], 3700)).toBe("happy");
    expect(revealFace([], null)).toBe("sorry");
  });
});
