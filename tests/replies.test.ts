import { describe, expect, it } from "vitest";
import { ASK_AGAIN, checkReply, FINAL_LINES, LINES, openingWord, templateReply } from "@/lib/engine/reply";
import { POINT_LINES } from "@/lib/engine/reply-lines";
import { TACTICS, TELLS, type Decision, type ShopkeeperId } from "@/lib/engine/types";

const LANGS = ["hinglish", "hi", "en"] as const;
const KEEPERS: ShopkeeperId[] = ["friendly", "stubborn"];
const actionOf = (reason: Decision["reason"]): Decision["action"] =>
  reason === "met_price" || reason === "good_offer" ? "accept" : reason === "confirm_amount" ? "clarify" : reason === "out_of_patience" || reason === "out_of_rounds" ? "walk_away" : reason === "buyer_walked" ? "buyer_left" : "counter";

describe("her lines", () => {
  it("has at least four ways to say each thing, each with its own first word", () => {
    for (const lines of [...Object.values(LINES), ...Object.values(FINAL_LINES), ...Object.values(POINT_LINES), ASK_AGAIN]) for (const lang of LANGS) {
      expect(lines[lang].length).toBeGreaterThanOrEqual(4);
    }
    for (const lines of [...Object.values(LINES), ...Object.values(POINT_LINES), ASK_AGAIN]) for (const lang of LANGS) {
      expect(new Set(lines[lang].map(openingWord)).size, lines[lang].join(" / ")).toBe(lines[lang].length);
    }
  });

  it("passes the reply check for every line, reason, pressure and shopkeeper", () => {
    let n = 0;
    for (const lang of LANGS) for (const keeper of KEEPERS) for (const tactic of TACTICS) for (let turn = 0; turn < 20; turn++) for (const reason of Object.keys(LINES) as Decision["reason"][]) {
      const action = actionOf(reason);
      const price = action === "walk_away" || action === "buyer_left" ? null : 4100;
      for (const tell of action === "counter" ? [null, ...TELLS] : [null]) {
        const d: Decision = { action, price, isFinal: tell !== null, tell, reason };
        const text = templateReply(d, lang, keeper, { lastLines: [], turn, tactic });
        const check = checkReply(text, d, keeper);
        if (!check.ok) throw new Error(`${check.why}: ${text}`);
        n++;
      }
    }
    expect(n).toBeGreaterThan(10_000);
  }, 30_000);

  it("never starts like her last three lines", () => {
    const d: Decision = { action: "counter", price: 4100, isFinal: false, tell: null, reason: "conceded" };
    for (const lang of LANGS) for (const tactic of TACTICS) {
      const said: string[] = [];
      for (let turn = 0; turn < 12; turn++) {
        const text = templateReply(d, lang, "friendly", { lastLines: said.slice(-3), turn, tactic });
        expect(checkReply(text, d, "friendly", said.slice(-3)), text).toEqual({ ok: true });
        said.push(text);
      }
    }
  });
});

describe("reply check", () => {
  const d: Decision = { action: "counter", price: 4100, isFinal: false, tell: null, reason: "conceded" };
  it("rejects a repeated opening, whatever the price", () => {
    expect(checkReply("अरे, इतने में नहीं! ₹4,100।", d, "friendly", ["अरे beta, ₹4,300 का है।"])).toEqual({ ok: false, why: "repeated_opening" });
    expect(checkReply("₹4,100 में ले जाइए।", d, "friendly", ["₹4,300 का है।"])).toEqual({ ok: false, why: "repeated_opening" });
    expect(checkReply("चलिए, ₹4,100।", d, "friendly", ["अरे beta, ₹4,300 का है।"])).toEqual({ ok: true });
  });
  it("still rejects the buyer's own number, even when she reacts to it", () => {
    expect(checkReply("वहाँ ₹3,400 में मिलता है? मेरा ₹4,100 है।", d, "friendly")).toEqual({ ok: false, why: "wrong_price" });
    expect(checkReply("You said 3400? I can do ₹4,100.", d, "friendly")).toEqual({ ok: false, why: "wrong_price" });
  });
  it("rejects 'like your own family' but keeps 'like home'", () => {
    const f: Decision = { ...d, isFinal: true, tell: "rapport" };
    expect(checkReply("तुम अपने परिवार जैसे हो, ₹4,100 final।", f, "friendly")).toEqual({ ok: false, why: "odd_hindi" });
    expect(checkReply("तुम तो घर जैसे हो, ₹4,100 final।", f, "friendly")).toEqual({ ok: true });
  });
});
