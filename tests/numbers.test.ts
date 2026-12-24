import { describe, expect, it } from "vitest";
import { formatRupees, parseAmounts, suggestScaled } from "@/lib/engine/numbers";

const values = (t: string) => parseAmounts(t).map((a) => a.value);

describe("spoken Hindi amounts", () => {
  it.each([
    ["dhai sau", 250], ["ढाई सौ रुपये", 250], ["saadhe teen hazaar", 3500], ["साढ़े तीन हज़ार", 3500],
    ["साढे तीन हजार", 3500], ["dedh sau", 150], ["डेढ़ हज़ार", 1500], ["sava sau", 125], ["sava do sau", 225],
    ["paune do sau", 175], ["पौने चार हज़ार", 3750], ["paanch sau pachaas", 550], ["पाँच सौ पचास", 550],
    ["do hazaar teen sau", 2300], ["paintis sau", 3500], ["पैंतीस सौ", 3500], ["35 sau", 3500], ["3.5k", 3500],
    ["₹3,500", 3500], ["३५०० रुपये", 3500], ["1,20,000", 120000], ["ek lakh bees hazaar", 120000],
    ["2.5 lakh", 250000], ["thirty five hundred", 3500], ["three thousand two hundred", 3200], ["teen so", 300],
    ["nabbe rupaye", 90], ["saath hazaar", 60000], ["bees rupaye", 20],
  ])("%s = %d", (text, value) => {
    expect(parseAmounts(text)).toEqual([{ value, ambiguous: false }]);
  });

  it("reads 'do' as 'give' after an amount", () => {
    expect(values("teen hazaar do")).toEqual([3000]);
    expect(values("तीन हज़ार दो ना")).toEqual([3000]);
    expect(values("kam kar do")).toEqual([]);
  });

  it("ignores everyday words and quantities", () => {
    expect(values("ek minute bhaiya")).toEqual([]);
    expect(values("mere saath aao")).toEqual([]);
    expect(values("aap k liye")).toEqual([]);
    expect(values("2 saal warranty aur 3 jar")).toEqual([]);
    expect(values("10% kam karo")).toEqual([]);
    expect(values("so what about 3200")).toEqual([3200]);
    expect(values("I can do ₹4,100")).toEqual([4100]);
  });

  it("keeps two separate prices apart", () => {
    expect(values("aap 4500 bol rahe ho, main 3500 dunga")).toEqual([4500, 3500]);
  });

  it("flags unclear amounts", () => {
    expect(parseAmounts("saadhe teen")).toEqual([{ value: 3.5, ambiguous: true }]);
    expect(parseAmounts("do teen hazaar")[0].ambiguous).toBe(true);
    expect(parseAmounts("3000 se 3500").every((a) => a.ambiguous)).toBe(true);
    expect(parseAmounts("₹3000-₹3500").every((a) => a.ambiguous)).toBe(true);
  });

  it("strict mode still sees quantities and percentages", () => {
    expect(parseAmounts("10% off", { strict: true })).toHaveLength(1);
  });

  it("suggests the missing scale", () => {
    expect(suggestScaled(3.5, 4500)).toBe(3500);
    expect(suggestScaled(35, 4500)).toBe(3500);
    expect(suggestScaled(7, 4500)).toBeNull();
  });

  it("formats with Indian grouping", () => expect(formatRupees(120000)).toBe("₹1,20,000"));
});
