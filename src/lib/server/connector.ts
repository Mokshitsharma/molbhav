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

export const TOOLS = [
  {
    name: "get_bargaining_lines",
    title: "Polite replies to a shopkeeper's trick",
    description: "What to say in Hinglish and English when an Indian shopkeeper uses a pressure line, such as \"this is my final price\". Returns 5 examples from the MolBhav phrasebook. Quote them as they are. Never choose or change the offer: ask the user what they can pay.",
    inputSchema: {
      type: "object",
      properties: {
        trick: { type: "string", enum: TRICKS, description: "The pressure line the shopkeeper is using" },
        offer: { type: "integer", minimum: 1, maximum: 10_000_000, description: "What the user says they can pay, in rupees. Leave it out if they have not said." },
      },
      required: ["trick"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "check_bill",
    title: "Check a bill before paying",
    description: "Adds up the lines of a shop bill, compares them with the printed total, and lists the add-on charges to bargain on. Send only numbers printed on the bill. The sums are done by code, so report them as they are.",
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
    annotations: { readOnlyHint: true, openWorldHint: false },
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
