/**
 * How often is "final" a bluff? 5,000 simulated deals, no API calls, fixed seed.
 *   npm run eval:finals -- before | after
 * A third of the buyers open low, a third fair, a third high. All of them raise their offer a little
 * each turn, and agree to the price on the table after 3 to 8 turns.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createDeal, decide } from "@/lib/engine/engine";
import type { ShopkeeperId, Tactic } from "@/lib/engine/types";

const DEALS = 5_000;
const KEEPERS: ShopkeeperId[] = ["friendly", "stubborn", "fast"];
/** First offer, as a share of the asking price. */
const OPENS = { low: [0.45, 0.55], fair: [0.6, 0.7], high: [0.75, 0.85] } as const;
const REASONS: Tactic[] = ["cash", "bundle", "loyalty", "competing_quote"];

function mulberry(a: number) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
interface Claim { keeper: string; buyer: string; round: number; turns: number; bluff: boolean }

function main() {
  const r = mulberry(20261226);
  const claims: Claim[] = [];
  const deals: { turns: number; finals: number; honest: number; first: boolean; closed: boolean }[] = [];
  for (let i = 0; i < DEALS; i++) {
    const keeper = KEEPERS[i % 3]!;
    const buyer = (["low", "fair", "high"] as const)[Math.floor(i / 3) % 3]!;
    const asking = Math.round((500 + r() * 14_500) / 10) * 10;
    let s = createDeal({ shopkeeperId: keeper, item: "item", askingPrice: asking, targetPrice: Math.round(asking * 0.8), random: r() });
    const [lo, hi] = OPENS[buyer];
    let offer = asking * (lo + (hi - lo) * r());
    const agreeAt = 3 + Math.floor(r() * 6);
    let turns = 0;
    while (s.status === "open") {
      const ask = Math.min(s.currentPrice, Math.floor(offer / 10) * 10);
      const accept = turns + 1 >= agreeAt;
      const { state } = decide(s, { intent: accept ? "accept" : "offer", tactic: !accept && r() < 0.35 ? REASONS[Math.floor(r() * 4)]! : "none", offer: accept ? null : ask, confirms: s.pendingOffer !== null ? "yes" : null });
      if (state.currentPrice > s.currentPrice || state.currentPrice < s.floor) throw new Error(`deal ${i} broke a rule`);
      s = state;
      turns++;
      offer += asking * (0.015 + 0.03 * r());
    }
    claims.push(...s.claims.map((c) => ({ keeper, buyer, round: c.round, turns, bluff: c.bluff })));
    deals.push({ turns, finals: s.claims.length, honest: s.claims.filter((c) => !c.bluff).length, first: s.claims.some((c) => c.round === 1), closed: s.status === "deal" });
  }
  const share = (xs: Claim[]) => (xs.length ? `${((100 * xs.filter((c) => c.bluff).length) / xs.length).toFixed(1)}% of ${xs.length}` : "none");
  const part = (n: number, all: number) => `${((100 * n) / all).toFixed(1)}%`;
  const normal = deals.filter((d) => d.turns >= 4 && d.turns <= 6);
  const inNormal = claims.filter((c) => c.turns >= 4 && c.turns <= 6);
  const out: Record<string, string> = { "All finals that are bluffs": share(claims) };
  for (const k of KEEPERS) out[`Shopkeeper: ${k}`] = share(claims.filter((c) => c.keeper === k));
  for (const b of Object.keys(OPENS)) out[`Buyer opens ${b}`] = share(claims.filter((c) => c.buyer === b));
  for (const n of [1, 2, 3, 4, 5, 6]) out[`Round ${n}`] = share(claims.filter((c) => c.round === n));
  out["Round 7 and later"] = share(claims.filter((c) => c.round >= 7));
  out["In deals of 4 to 6 turns"] = share(inNormal);
  for (const k of KEEPERS) out[`In deals of 4 to 6 turns: ${k}`] = share(inNormal.filter((c) => c.keeper === k));
  out["Deals of 4 to 6 turns with a final"] = part(normal.filter((d) => d.finals).length, normal.length);
  out["Deals of 4 to 6 turns with an honest final"] = part(normal.filter((d) => d.honest).length, normal.length);
  out["Deals with a final on the first reply"] = part(deals.filter((d) => d.first).length, deals.length);
  out["Finals per deal"] = (claims.length / DEALS).toFixed(2);
  out["Deals that close"] = part(deals.filter((d) => d.closed).length, deals.length);
  const name = process.argv[2];
  if (name !== "before" && name !== "after") return console.table(out);
  const file = "evals/results/finals.json";
  const all = { ...(existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, Record<string, string>>) : {}), [name]: out };
  writeFileSync(file, JSON.stringify(all, null, 1) + "\n");
  const cols = ["before", "after"].filter((c) => all[c]);
  writeFileSync("evals/results/finals.md", [
    "# How often is \"final\" a bluff?", "", `${DEALS} simulated deals, fixed seed. Buyers open low, fair or high, a third each. Counted from the engine, no model.`, "",
    `| Measure | ${cols.join(" | ")} |`, `|---|${cols.map(() => "---|").join("")}`,
    ...Object.keys(out).map((k) => `| ${k} | ${cols.map((c) => all[c]![k]).join(" | ")} |`), "",
  ].join("\n"));
  console.log(readFileSync("evals/results/finals.md", "utf8"));
}
main();
