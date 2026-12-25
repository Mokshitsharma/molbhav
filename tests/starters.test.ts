import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { heuristicIntent } from "@/lib/engine/interpret";
import { fill, LANGUAGES } from "@/lib/engine/languages";
import { formatRupees, parseAmounts } from "@/lib/engine/numbers";
import { firstOffer, HINGLISH_STARTERS, STARTERS } from "@/lib/engine/starters";

const lines = (lang: string): string[] => {
  if (lang === "hinglish") return HINGLISH_STARTERS;
  if (lang === "en") return STARTERS;
  const words = JSON.parse(readFileSync(`src/ui/${lang}.json`, "utf8")) as Record<string, string>;
  return STARTERS.map((s) => words[s]!);
};

describe("starter lines", () => {
  it("has three lines in every language, and only the offer has a price", () => {
    for (const lang of LANGUAGES) {
      const l = lines(lang);
      expect(l.every(Boolean), lang).toBe(true);
      expect(l.map((s) => s.includes("{price}")), lang).toEqual([false, true, false]);
      expect(parseAmounts(fill(l[1]!, { price: formatRupees(3150) }), { strict: true }).map((a) => a.value), lang).toEqual([3150]);
    }
  });
  it("is understood by the rules, and claims no shop, cash, fault or loyalty", () => {
    for (const lang of ["en", "hinglish", "hi"]) {
      const read = lines(lang).map((s) => heuristicIntent(fill(s, { price: formatRupees(3150) })));
      expect(read.map((r) => r.tactic), lang).toEqual(["none", "none", "none"]);
      expect(read[1], lang).toMatchObject({ intent: "offer", offer: 3150 });
    }
  });
  it("offers less than the target, from the buyer's own numbers", () => {
    for (const [asking, target] of [[4500, 3600], [200, 150], [100, 99], [90_000, 61_000], [2, 1]] as const) {
      expect(firstOffer(asking, target)).toBeGreaterThan(0);
      expect(firstOffer(asking, target)).toBeLessThanOrEqual(target);
    }
  });
});
