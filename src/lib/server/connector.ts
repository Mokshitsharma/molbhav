import "server-only";
import tricks from "@/components/tricks.json";
import { addedUp, billTips, readBill, threeLines } from "@/lib/engine/bill";
import { fill, type Values } from "@/lib/engine/languages";
import { formatRupees } from "@/lib/engine/numbers";

/** The tools Sarvam Cowork gets from MolBhav. Plain code: no model runs here, and nothing is stored. */
const SITE = "https://molbhav-six.vercel.app";
/** Keys Cowork can choose from, in the order of the phrasebook. */
const TRICKS = ["final_price", "hurry", "losing_money", "family", "quality", "others_charge_more", "extra_charge", "no_bargaining"] as const;

const rows = (what: string, label: string) => ({
  type: "array",
  maxItems: 30,
  description: what,
  items: { type: "object", properties: { [label]: { type: "string" }, amount: { type: "number", description: "Rupees printed on that line" } }, required: [label, "amount"] },
});

/** Both tools only read: they change nothing, call no other service, and give the same answer every time. */
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/**
 * Descriptions say what a tool does and returns. How an agent should use it is in cowork/SKILL.md:
 * Sarvam's review holds a connector whose descriptions give the agent orders.
 */
export const TOOLS = [
  {
    name: "get_bargaining_lines",
    title: "Polite replies to a shopkeeper's trick",
    description: "Returns 5 polite replies, in Hinglish and English, to one pressure line used by Indian shopkeepers, such as \"this is my final price\". The replies come from a fixed phrasebook. The offer appears in them only if it is given; no price is suggested.",
    inputSchema: {
      type: "object",
      properties: {
        trick: { type: "string", enum: TRICKS, description: "The pressure line the shopkeeper is using" },
        offer: { type: "integer", minimum: 1, maximum: 10_000_000, description: "The price the shopper can pay, in rupees. Optional: without it, the replies have a blank." },
      },
      required: ["trick"],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
  {
    name: "check_bill",
    title: "Check a bill before paying",
    description: "Adds up the lines of a shop bill, compares them with the printed total, and lists the add-on charges. The sums are done by code. Nothing is stored.",
    inputSchema: {
      type: "object",
      properties: {
        items: rows("The goods. For two fans at ₹2,400, amount is 4800.", "name"),
        charges: rows("Add-ons, such as delivery, installation or packing", "label"),
        taxes: rows("Taxes, such as GST", "label"),
        discount: { type: "number", minimum: 0 },
        total: { type: "number", minimum: 0, description: "The total printed on the bill" },
      },
      required: ["items", "total"],
      additionalProperties: false,
    },
    annotations: READ_ONLY,
  },
];

export type ToolResult = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; isError?: true };

const done = (data: Record<string, unknown>): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data });
/** Cowork reads this and can correct itself. */
const sorry = (text: string): ToolResult => ({ content: [{ type: "text", text }], isError: true });

function lines(args: Record<string, unknown>): ToolResult {
  const trick = tricks[TRICKS.indexOf(args.trick as (typeof TRICKS)[number])];
  if (!trick) return sorry(`trick must be one of: ${TRICKS.join(", ")}`);
  const { offer } = args;
  if (offer !== undefined && !(Number.isInteger(offer) && (offer as number) >= 1 && (offer as number) <= 10_000_000)) return sorry("offer must be a whole number of rupees, such as 3200");
  const say = (line: string) => line.replace("{offer}", offer === undefined ? "₹___" : formatRupees(offer as number));
  return done({
    trick: trick.name,
    replies: trick.rows.map((r) => ({ where: r.where, shopkeeper: r.they, shopkeeper_english: r.theyEn, you_say: say(r.you), you_say_english: say(r.youEn), why_it_works: r.why })),
    practise: SITE,
  });
}

function bill(args: Record<string, unknown>): ToolResult {
  const b = readBill({ ...args, seller_name: null });
  if (!b.items.length || !b.total) return sorry("Send at least one item with its amount, and the total printed on the bill");
  const say = ({ line, values }: { line: string; values: Values }) => fill(line, values);
  return done({
    lines_add_up_to: addedUp(b),
    total_on_bill: b.total,
    difference: Math.round((b.total - addedUp(b)) * 100) / 100,
    tips: billTips(b).map((t) => ({ title: fill(t.title, t.values), why: fill(t.why, t.values) })),
    things_to_say: threeLines(b).map(say),
    practise: SITE,
  });
}

/** Null when there is no such tool. */
export function callTool(name: unknown, args: unknown): ToolResult | null {
  const given = args && typeof args === "object" && !Array.isArray(args) ? (args as Record<string, unknown>) : {};
  if (name === "get_bargaining_lines") return lines(given);
  if (name === "check_bill") return bill(given);
  return null;
}
