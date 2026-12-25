import { describe, expect, it } from "vitest";
import { hint } from "@/lib/engine/coach";
import { copilotMove, honestLine } from "@/lib/engine/copilot";
import { hearingsDiffer, heuristicIntent, understand } from "@/lib/engine/interpret";
import { inScript, languageCode, LANGUAGES, REGIONAL } from "@/lib/engine/languages";
import native from "@/lib/engine/native-lines.json";
import { parseAmounts } from "@/lib/engine/numbers";
import { checkReply, openingLine } from "@/lib/engine/reply";
import type { Decision } from "@/lib/engine/types";

const hold: Decision = { action: "hold", price: 4100, isFinal: false, tell: null, reason: "at_limit" };
const ctx = { currentPrice: 4500, pendingOffer: null };

describe("nine more languages", () => {
  it("has every backup line in every language, and opens with only the asking price", () => {
    const keys = Object.keys(native.bn.f).sort();
    for (const l of REGIONAL) {
      for (const g of ["f", "m"] as const) expect(Object.keys(native[l][g]).sort()).toEqual(keys);
      for (const k of ["friendly", "stubborn", "fast"] as const) expect(parseAmounts(openingLine(k, 4500, l), { strict: true }).map((a) => a.value)).toEqual([4500]);
    }
    expect(new Set(LANGUAGES.map(languageCode)).size).toBe(11);
  });
  it("notices a reply in the wrong language", () => {
    for (const l of REGIONAL) {
      expect(inScript(openingLine("fast", 4500, l), l)).toBe(true);
      expect(inScript("Okay, final ₹4,100.", l)).toBe(false);
      if (l !== "mr") expect(inScript("थोड़ा कम कर दीजिए, ₹1,350 में दे दीजिए।", l)).toBe(false);
    }
    expect(inScript("थोड़ा कम कर दीजिए", "en")).toBe(false);
    expect(inScript("যা ইচ্ছে। ₹4,100", "bn")).toBe(true); // "।" is shared by many languages
  });
  it("reads digits in every Indian script", () => {
    for (const n of ["३५००", "৩৫০০", "૩૫૦૦", "੩੫੦੦", "୩୫୦୦", "௩௫௦௦", "౩౫౦౦", "೩೫೦೦", "൩൫൦൦"]) expect(parseAmounts(`₹${n}`)[0]?.value).toBe(3500);
  });
  it.each(["விலை ₹4,100. இது மூவாயிரம் இல்ல", "দাম ₹4,100, তিন হাজার না", "ధర ₹4,100, మూడు వేలు కాదు", "ಬೆಲೆ ₹4,100, ಮೂರು ಸಾವಿರ ಅಲ್ಲ", "വില ₹4,100, മൂവായിരം അല്ല"])("rejects a second price hidden in words: %s", (t) => {
    expect(checkReply(t, hold)).toEqual({ ok: false, why: "price_in_words" });
  });
  it.each(["இதுதான் கடைசி விலை ₹4,100", "এটাই শেষ দাম ₹4,100", "ही शेवटची किंमत ₹4,100", "ఇదే చివరి ధర ₹4,100"])("spots a final nobody planned: %s", (t) => {
    expect(checkReply(t, hold)).toEqual({ ok: false, why: "unplanned_final" });
  });
});

describe("two hearings of one clip", () => {
  it("agrees, disagrees, or has nothing to compare", () => {
    expect(hearingsDiffer("3500 கொடுங்க", "Give it for ₹3500.")).toBe(false);
    expect(hearingsDiffer("3500 கொடுங்க", "Give it for ₹3600.")).toBe(true);
    expect(hearingsDiffer("3.5 ಸಾವಿರ ಕೊಡಿ", "Give ₹3500 for that.")).toBe(false);
  });
  it("uses a price only when the hearings match", () => {
    const raw = { intent: "offer", tactic: "none", offer: 3500 } as const;
    expect(understand("3500 கொடுங்க", "Give it for ₹3500.", raw, ctx)).toMatchObject({ offer: 3500 });
    expect(understand("3500 கொடுங்க", "Give it for ₹3500.", raw, ctx).offerUnclear).toBeFalsy();
    expect(understand("3500 கொடுங்க", "Give it for ₹3600.", raw, ctx).offerUnclear).toBe(true);
  });
  it.each([["It is too expensive, reduce it.", "ask_discount"], ["Okay, pack it.", "accept"], ["Leave it, I am going.", "leave"], ["Does it have a warranty?", "question"]])("keyword rules read %s", (t, intent) => {
    expect(heuristicIntent(t).intent).toBe(intent);
  });
});

describe("advice outside Hindi", () => {
  it("never claims a limit while the shopper has room", () => {
    const move = { action: "offer", price: 1350, why: "", line: "" } as const;
    expect(honestLine("Please, I can give ₹1,350 only.", move, 1700)).toBe(false);
    expect(honestLine("Please reduce the price, can you give it for ₹1,350?", move, 1700)).toBe(true);
  });
  it("is written in English, ready to translate, with one price", () => {
    const h = hint({ currentPrice: 4500, targetPrice: 3600, lastOffer: null, usedTactics: [] }, null, "ta");
    expect(h.line).not.toMatch(/[\u0900-\u097f]/);
    expect(parseAmounts(h.line, { strict: true }).map((a) => a.value)).toEqual([h.offer]);
    for (const [current, lastOffer] of [[4500, null], [4000, 3600], [3500, 3000], [3900, 3900], [4400, 3900]] as const) {
      const s = { item: "Saree", quoted: 4500, target: 3600, max: 3900, current, lastOffer, suggested: null, heard: [], openers: 0, lang: "ta" as const };
      const m = copilotMove(s);
      expect(m.line).not.toMatch(/[\u0900-\u097f]/);
      expect(honestLine(m.line, m, s.max)).toBe(true);
      expect(m.price ?? 0).toBeLessThanOrEqual(s.max);
    }
  });
});
