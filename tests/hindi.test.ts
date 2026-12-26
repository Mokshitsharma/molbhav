import { describe, expect, it } from "vitest";
import { createDeal, decide } from "@/lib/engine/engine";
import { hindiProblem } from "@/lib/engine/hindi";
import { checkReply, LINES, openingLine, templateReply } from "@/lib/engine/reply";
import { TACTICS, TELLS, type Decision, type ShopkeeperId } from "@/lib/engine/types";

const KEEPERS: ShopkeeperId[] = ["friendly", "stubborn", "fast"];
const d: Decision = { action: "counter", price: 4100, isFinal: false, tell: null, reason: "conceded" };

describe("how each shopkeeper addresses the buyer in Hindi", () => {
  it.each([
    ["अरे बेटा, तुम्हारे लिए ₹4,100 में दूँगी।", null],
    ["देखो बेटा, इसके लिए ₹4,100 चाहिए।", null],
    ["देखिए बेटा, ₹4,100 में दूँगी।", "says_aap"],
    ["अरे बेटा, आप ₹4,100 दे दो।", "mixed_address"],
    ["तुम बताओ बेटा, आपको ₹4,100 ठीक है?", "mixed_address"],
    ["बेटा, ₹4,100 है। कितना देंगे?", "says_aap"],
    ["अरे बीटा, तुम ₹4,100 में ले जाओ।", "misspelt_beta"],
    ["तुम ₹4,100 में ले जाओ।", "no_beta"],
    ["भैया, सोच में पड़ गई। देखो बेटा, ₹4,100 में दूँगी।", "mixed_address"],
  ])("Sunita didi: %s", (line, why) => expect(hindiProblem(line, "friendly")).toBe(why));
  it.each([
    ["देखिए, आपके लिए ₹4,100 में दूँगा। दो piece का दाम अलग होगा।", null],
    ["नुकसान होगा, पर ₹4,100 में ले जाइए।", null],
    ["देखो, ₹4,100 में दूँगा।", "says_tum"],
    ["आप ₹4,100 में ले लो।", "mixed_address"],
    ["आपके लिए ₹4,100, अभी दे दो।", "mixed_address"],
    ["कितना दोगे? ₹4,100 है।", "says_tum"],
    ["बेटा, ₹4,100 का है।", "says_beta"],
  ])("Gupta ji and Raju bhai: %s", (line, why) => { for (const k of ["stubborn", "fast"] as const) expect(hindiProblem(line, k)).toBe(why); });

  it("holds for every backup line and opening, in Hindi and Hinglish", () => {
    const bad: string[] = [];
    for (const lang of ["hinglish", "hi"] as const) for (const keeper of KEEPERS) {
      const see = (text: string) => { const why = hindiProblem(text, keeper); if (why) bad.push(`${keeper} ${why}: ${text}`); };
      see(openingLine(keeper, 4500, lang));
      for (const reason of Object.keys(LINES) as Decision["reason"][]) for (const tactic of TACTICS) for (const tell of [null, ...TELLS]) for (let turn = 0; turn < 5; turn++) {
        see(templateReply({ action: "counter", price: 4100, isFinal: tell !== null, tell, reason }, lang, keeper, { lastLines: [], turn, tactic }));
      }
      see(templateReply({ action: "clarify", price: null, isFinal: false, tell: null, reason: "confirm_amount" }, lang, keeper));
    }
    expect([...new Set(bad)]).toEqual([]);
  }, 30_000);
  it("leaves English and Marathi alone", () => {
    expect(checkReply("Alright beta, I can do ₹4,100.", d, "friendly", [], { lang: "en" })).toEqual({ ok: true });
    expect(checkReply("तुम्ही बघा, ₹4,100 ला देते.", d, "friendly", [], { lang: "mr" })).toEqual({ ok: true });
  });
});

describe("only the buyer's latest point", () => {
  const before = ["bagal wali dukaan 3400 mein de rahi hai", "cash dunga abhi"];
  const check = (text: string, now: string) => checkReply(text, d, "stubborn", [], { lang: "hinglish", now, before });
  it("rejects a reply that goes back to an older one", () => {
    expect(check("दूसरी दुकान का माल अलग है। ₹4,100 लगेगा।", "3100 theek hai?")).toEqual({ ok: false, why: "old_point" });
    expect(check("Cash की बात अच्छी है, ₹4,100।", "is par scratch hai")).toEqual({ ok: false, why: "old_point" });
  });
  it("allows the point they just made, or made again", () => {
    expect(check("Scratch छोटा है, ₹4,100।", "is par scratch hai")).toEqual({ ok: true });
    expect(check("Cash की बात अच्छी है, ₹4,100।", "cash hi dunga")).toEqual({ ok: true });
  });
  it("does not mix up other customers with other shops", () => {
    expect(check("दूसरे customer भी हैं, ₹4,100।", "3100")).toEqual({ ok: true });
  });
});

describe("honest finals", () => {
  it("are common enough, for every shopkeeper, and rare on the first reply", () => {
    let seed = 5;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const keeper of KEEPERS) {
      let bluffs = 0, all = 0, first = 0;
      for (let i = 0; i < 1000; i++) {
        let s = createDeal({ shopkeeperId: keeper, item: "x", askingPrice: 4500, targetPrice: 3600, random: r() });
        let offer = 4500 * (0.5 + 0.3 * r());
        for (let turn = 0; turn < 5 && s.status === "open"; turn++, offer += 130) s = decide(s, { intent: "offer", tactic: "none", offer: Math.min(s.currentPrice, Math.floor(offer)) }).state;
        all += s.claims.length;
        bluffs += s.claims.filter((c) => c.bluff).length;
        first += Number(s.claims[0]?.round === 1);
      }
      expect(bluffs / all, keeper).toBeGreaterThan(0.45);
      expect(bluffs / all, keeper).toBeLessThan(0.8);
      expect(first / 1000, keeper).toBeLessThan(0.1);
    }
  });
});
