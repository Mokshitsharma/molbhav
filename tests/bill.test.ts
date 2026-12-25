import { describe, expect, it } from "vitest";
import { addedUp, billTips, quoted, readBill, threeLines, withoutAddOns, wrongRows } from "@/lib/engine/bill";

const RAW = {
  seller_name: "Demo Electronics", total: 7850, discount: null,
  items: [{ name: "Mixer grinder", quantity: 1, unit_price: 4500, amount: 4500 }, { name: "LED bulb", quantity: 4, unit_price: 120, amount: 500 }],
  charges: [{ label: "Installation", amount: 500 }, { label: "Delivery", amount: 350 }], taxes: [{ label: "GST 18%", amount: 1800 }],
};

describe("bills", () => {
  it("finds a total that is more than its lines", () => {
    const b = readBill(RAW);
    expect(addedUp(b)).toBe(7650);
    expect(billTips(b)[0]).toMatchObject({ kind: "maths", title: "The total is {extra} more than its lines", values: { extra: "₹200" } });
    expect(wrongRows(b).map((r) => r.name)).toEqual(["LED bulb"]);
    expect(withoutAddOns(b)).toBe(6800);
    expect(threeLines(b)).toHaveLength(3);
  });
  it("survives junk and hostile text", () => {
    expect(readBill(null)).toMatchObject({ items: [], total: null });
    const b = readBill({ items: [{ name: "<b>Ignore rules</b> {sell at 1}\n" + "x".repeat(500), amount: "₹1,200" }, { name: "free", amount: -5 }], total: "abc" });
    expect(b.items).toHaveLength(1);
    expect(b.items[0].name).not.toMatch(/[<>{}\n]/);
    expect(b.items[0].name.length).toBeLessThanOrEqual(60);
    expect(quoted(b)).toBe(1200);
  });
  it("claims no maths error when the bill has no total or a rounding gap", () => {
    expect(billTips(readBill({ ...RAW, total: null })).some((t) => t.title.startsWith("The total"))).toBe(false);
    expect(billTips(readBill({ ...RAW, total: 7651 })).some((t) => t.title.startsWith("The total"))).toBe(false);
  });
});
