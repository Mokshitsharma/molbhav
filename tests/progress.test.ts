import { describe, expect, it } from "vitest";
import { goalProgress, habits, makeGoal, nextPractice, type Practice } from "@/lib/engine/progress";
import type { Tell } from "@/lib/engine/types";

const on = (y: number, m: number, d = 15) => new Date(y, m - 1, d).getTime();
const buy = (at: number, quoted: number, paid: number) => ({ at, item: "Saree", quoted, paid });
const deal = (more: Partial<Practice> = {}): Practice => ({ at: 1, item: "Saree", askingPrice: 2000, targetPrice: 1500, shopkeeperId: "friendly", score: 50, finalPrice: 1600, mistake: "none", claims: [], ...more });
const claim = (tell: Tell, caught = false, bluff = true) => ({ tell, caught, bluff });

describe("yearly goal", () => {
  it("plans next year in December and this year otherwise", () => {
    expect(makeGoal(10_000, null, on(2026, 12, 25))).toEqual({ amount: 10_000, year: 2027, from: 0 });
    expect(makeGoal(10_000, null, on(2027, 3)).year).toBe(2027);
  });
  it("keeps savings when the amount changes, and starts again after the year ends", () => {
    const g = makeGoal(10_000, null, on(2026, 12));
    expect(makeGoal(5_000, g, on(2027, 6))).toEqual({ ...g, amount: 5_000 });
    const next = makeGoal(8_000, g, on(2028, 1, 2));
    expect(next.year).toBe(2028);
    const deals = [buy(on(2027, 5), 2000, 1500), buy(on(2028, 1, 1), 900, 800)];
    expect(goalProgress(next, deals, on(2028, 1, 2)).saved).toBe(100);
    expect(goalProgress(g, deals, on(2028, 1, 2))).toMatchObject({ saved: 500, over: true, perMonth: 0 });
  });
  it("shows a monthly pace and stops at 100%", () => {
    const g = makeGoal(12_000, null, on(2026, 12));
    expect(goalProgress(g, [], on(2026, 12))).toMatchObject({ saved: 0, percent: 0, perMonth: 1000 });
    expect(goalProgress(g, [], on(2027, 12)).perMonth).toBe(12_000);
    expect(goalProgress(g, [buy(on(2027, 2), 20_000, 5_000)], on(2027, 3))).toMatchObject({ percent: 100, left: 0, perMonth: 0 });
    // 99.9% is not finished yet.
    expect(goalProgress(g, [buy(on(2027, 2), 11_999, 9)], on(2027, 3)).percent).toBe(99);
  });
});

describe("habits", () => {
  it("counts only bluffs, and a walk-away is not falling for one", () => {
    const h = habits([deal({ claims: [claim("hurry"), claim("hurry", true), claim("loss", false, false)] }), deal({ finalPrice: null, claims: [claim("rapport")] })]);
    expect(h).toEqual([expect.objectContaining({ tell: "hurry", faced: 2, fell: 1 }), expect.objectContaining({ tell: "rapport", faced: 1, fell: 0 })]);
  });
  it("sends you to the shopkeeper who uses that trick", () => {
    expect(nextPractice([deal({ claims: [claim("hurry")] })])?.keeper).toBe("fast");
    expect(nextPractice([deal({ claims: [claim("loss")] })])?.keeper).toBe("stubborn");
    expect(nextPractice([deal({ shopkeeperId: "fast", claims: [claim("rapport")] })])?.keeper).toBe("friendly");
  });
  it("falls back to a repeated mistake, then to a harder shopkeeper", () => {
    expect(nextPractice([deal({ mistake: "no_reason" }), deal({ mistake: "no_reason" })])?.title).toContain("without a reason");
    expect(nextPractice([deal({ mistake: "no_reason" })])?.keeper).toBe("fast");
    expect(nextPractice([])).toBeNull();
  });
  it("forgets old habits and reads attempts saved by older versions", () => {
    const old = { ...deal(), claims: undefined, mistake: undefined };
    expect(nextPractice([old])?.title).toContain("No repeated mistake");
    expect(nextPractice([deal({ claims: [claim("hurry")] }), ...Array.from({ length: 8 }, () => deal())])?.title).toContain("No repeated mistake");
  });
});
