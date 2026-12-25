import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fill, LANGUAGES } from "@/lib/engine/languages";
import { uiProblem, uiStrings } from "../scripts/ui-strings";

const all = uiStrings();

describe("screens in every language", () => {
  it("finds the text of the screens", () => {
    expect(all.length).toBeGreaterThan(200);
    expect(all).toEqual(expect.arrayContaining(["Bargain now", "Ask the shopkeeper before listening", "The total is {extra} more than its lines"]));
  });
  it.each(LANGUAGES.filter((l) => l !== "hinglish" && l !== "en"))("%s has every sentence, with the same numbers and gaps", (lang) => {
    const words = JSON.parse(readFileSync(`src/ui/${lang}.json`, "utf8")) as Record<string, string>;
    expect(all.flatMap((s) => { const p = uiProblem(s, words[s] ?? "", lang); return p ? [`${s}: ${p}`] : []; })).toEqual([]);
  });
  it("rejects a changed price, a lost gap and the wrong script", () => {
    expect(uiProblem("At least ₹10", "कम से कम ₹100", "hi")).not.toBeNull();
    expect(uiProblem("Deal at {price}", "सौदा पक्का", "hi")).not.toBeNull();
    expect(uiProblem("Bargain now", "अभी मोलभाव करें", "ta")).not.toBeNull();
  });
  it("fills gaps and leaves unknown ones visible", () => {
    expect(fill("{a} of {b}", { a: 1 })).toBe("1 of {b}");
  });
});
