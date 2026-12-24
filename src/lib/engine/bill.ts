import { formatRupees } from "./numbers";

export interface BillItem { name: string; quantity: number; unitPrice: number | null; amount: number }
export interface BillLine { label: string; amount: number }
export interface Bill { seller: string | null; items: BillItem[]; charges: BillLine[]; taxes: BillLine[]; discount: number; total: number | null }

export interface Tip { kind: "maths" | "fee" | "bulk" | "bundle" | "quote" | "tax"; title: string; why: string; line: string | null }

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[₹,\s]/g, "")) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 1e8 ? Math.round(n * 100) / 100 : null;
};
/** Bill text is untrusted. Keep it short and plain before it is shown or sent anywhere. */
const text = (v: unknown, max = 60): string => (typeof v === "string" ? v.replace(/[^\p{L}\p{M}\p{N} .,&()/+%'-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, 30) : []);
const lines = (v: unknown): BillLine[] => list(v).flatMap((x) => {
  const amount = num(x.amount);
  return amount ? [{ label: text(x.label) || "Charge", amount }] : [];
});

/** Turn whatever Document AI returned into a bill we can rely on. */
export function readBill(raw: unknown): Bill {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const items = list(r.items).flatMap((x) => {
    const quantity = num(x.quantity) || 1;
    const unitPrice = num(x.unit_price);
    const amount = num(x.amount) ?? (unitPrice === null ? null : Math.round(unitPrice * quantity * 100) / 100);
    const name = text(x.name);
    return name && amount ? [{ name, quantity, unitPrice, amount }] : [];
  });
  return { seller: text(r.seller_name) || null, items, charges: lines(r.charges), taxes: lines(r.taxes), discount: num(r.discount) ?? 0, total: num(r.total) };
}

/** "Installation / फिटिंग" is easier to say as "Installation". */
const spoken = (s: string) => s.split(" / ")[0].trim() || s;
const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + x.amount, 0);

/** What the printed lines add up to. */
export const addedUp = (b: Bill) => Math.round((sum(b.items) + sum(b.charges) + sum(b.taxes) - b.discount) * 100) / 100;

/** The price to bargain on: the printed total, or the sum when there is none. */
export const quoted = (b: Bill) => Math.round(b.total ?? addedUp(b));

/** Rows whose quantity x rate does not match the printed amount. */
export const wrongRows = (b: Bill) => b.items.filter((i) => i.unitPrice !== null && Math.abs(i.unitPrice * i.quantity - i.amount) > 1);

export function billTips(b: Bill): Tip[] {
  const tips: Tip[] = [];
  const total = b.total;
  const extra = total === null ? 0 : Math.round(total - addedUp(b));
  if (extra >= 2) {
    tips.push({ kind: "maths", title: `The total is ${formatRupees(extra)} more than its lines`, why: `The lines we read add up to ${formatRupees(addedUp(b))}, but the bill says ${formatRupees(total!)}. Check it before you pay.`, line: `Total एक बार फिर जोड़िए, ${formatRupees(extra)} ज़्यादा लग रहा है।` });
  }
  for (const r of wrongRows(b).slice(0, 2)) {
    const should = Math.round(r.unitPrice! * r.quantity);
    if (r.amount > should) tips.push({ kind: "maths", title: `Check the row for ${r.name}`, why: `${r.quantity} at ${formatRupees(r.unitPrice!)} is ${formatRupees(should)}, but the row says ${formatRupees(r.amount)}.`, line: `${spoken(r.name)} का हिसाब फिर से देखिए।` });
  }
  for (const c of [...b.charges].sort((x, y) => y.amount - x.amount).slice(0, 3)) {
    tips.push({ kind: "fee", title: `${c.label}: ${formatRupees(c.amount)}`, why: "This is an add-on, not the item itself. Ask for it to be dropped.", line: `${spoken(c.label)} के ${formatRupees(c.amount)} हटा दीजिए, फिर final करते हैं।` });
  }
  const many = b.items.filter((i) => i.quantity >= 2 && Number.isInteger(i.quantity)).sort((x, y) => y.amount - x.amount)[0];
  if (many) tips.push({ kind: "bulk", title: `You are buying ${many.quantity} of ${many.name}`, why: "Quantity is a fair reason to ask for a better rate.", line: `${many.quantity} ले रहे हैं, rate थोड़ा कम कीजिए।` });
  if (b.items.length >= 2) tips.push({ kind: "bundle", title: `${b.items.length} items on one bill`, why: "Ask for one price for everything together.", line: "सब एक साथ ले रहे हैं, पूरे bill पर कुछ कम कीजिए।" });
  if (b.taxes.length) tips.push({ kind: "tax", title: "Tax follows the price", why: "Bargain on the item price. The tax falls with it. Keep the bill, you need it for returns and warranty.", line: null });
  tips.push({ kind: "quote", title: "Another shop's quote", why: "Mention it only if you really have one. Show it if asked.", line: null });
  return tips;
}

/** Three things to say, most valuable first. */
export function threeLines(b: Bill): string[] {
  const own = billTips(b).flatMap((t) => (t.line ? [t.line] : []));
  const spare = ["अभी payment कर देंगे, best price बताइए।", "इसमें थोड़ा कम हो सकता है?", "अच्छा भाव दीजिए, फिर आपके पास ही आएँगे।"];
  return [...own, ...spare].slice(0, 3);
}

/** A fact from the bill, not a market price: what is left if every add-on is dropped. */
export function withoutAddOns(b: Bill): number | null {
  const off = sum(b.charges) + Math.max(0, b.total === null ? 0 : b.total - addedUp(b));
  const left = Math.floor(quoted(b) - off);
  return off >= 1 && left > 0 ? left : null;
}

export function billName(b: Bill): string {
  const first = b.items[0]?.name ?? "Items on this bill";
  return (b.items.length > 1 ? `${first.slice(0, 50)} + ${b.items.length - 1} more` : first).slice(0, 80);
}
