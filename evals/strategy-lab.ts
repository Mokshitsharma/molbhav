/**
 * Strategy Lab: simulated buyers against the app's own shopkeepers. Offline,
 * no API calls, fixed seed. Run with: npm run lab
 */
import { writeFileSync } from "node:fs";
import { nextOffer } from "@/lib/engine/coach";
import { createDeal, decide } from "@/lib/engine/engine";
import { SHOPKEEPERS } from "@/lib/engine/shopkeepers";
import type { BuyerMove, DealState, ShopkeeperId, Tactic } from "@/lib/engine/types";

const DEALS = 500; // per strategy and shopkeeper: 5 x 3 x 500 = 7,500
const SEED = 20261225;
const TARGET = 0.8;
const MAXIMUM = 0.9;

interface Seen { s: DealState; max: number; justFinal: boolean; turn: number; walked: boolean }
const say = (intent: BuyerMove["intent"], offer: number | null = null, tactic: Tactic = "none"): BuyerMove => ({ intent, offer, tactic });
const REASONS: Tactic[] = ["cash", "bundle", "loyalty"];

/** Offers climb from low to the target; the last price is taken if it is within the maximum. */
function climb(v: Seen, reasons: boolean): BuyerMove {
  if (v.s.currentPrice <= v.s.targetPrice) return say("accept");
  if (v.s.patience <= 1) return v.s.currentPrice <= v.max ? say("accept") : say("leave");
  return say("offer", nextOffer(v.s), reasons ? (REASONS[v.turn] ?? "none") : "none");
}

const STRATEGIES: { id: string; name: string; how: string; play: (v: Seen) => BuyerMove }[] = [
  { id: "ask", name: "Ask once, then pay", how: "Asks for a discount without naming a price, then accepts.", play: (v) => (v.turn === 0 ? say("ask_discount") : say("accept")) },
  { id: "believe", name: "Believe the first “final”", how: "Offers low and climbs, but stops at the first “final price”.", play: (v) => (v.justFinal ? (v.s.currentPrice <= v.max ? say("accept") : say("leave")) : climb(v, false)) },
  { id: "hold", name: "Keep going after “final”", how: "Same offers, but keeps bargaining politely after “final”.", play: (v) => climb(v, false) },
  { id: "reasons", name: "Keep going, with reasons", how: "Same, and gives a true reason with each of the first three offers.", play: (v) => climb(v, true) },
  { id: "walk", name: "Reasons, then walk away", how: "Same, and starts to leave once at the first “final”.", play: (v) => (v.justFinal && !v.walked && v.s.currentPrice > v.s.targetPrice ? say("leave") : climb(v, true)) },
];

function mulberry(seed: number) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
/** 95% interval for a mean, normal approximation. */
const ci = (x: number[]) => { const m = mean(x), sd = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1)), h = (1.96 * sd) / Math.sqrt(x.length); return [m - h, m + h]; };
const pct = (n: number) => Math.round(n * 1000) / 10;

function main() {
  const rows = [];
  const kept: Record<string, number[]> = {};
  for (const keeper of Object.keys(SHOPKEEPERS) as ShopkeeperId[]) {
    for (const st of STRATEGIES) {
      const rand = mulberry(SEED); // Every strategy meets the same 500 shopkeepers.
      const off: number[] = [];
      let deals = 0, turns = 0;
      for (let i = 0; i < DEALS; i++) {
        const asking = Math.round((500 + rand() * 9500) / 10) * 10;
        let s = createDeal({ shopkeeperId: keeper, item: "item", askingPrice: asking, targetPrice: Math.round(asking * TARGET), random: rand() });
        const v: Seen = { s, max: Math.floor(asking * MAXIMUM), justFinal: false, turn: 0, walked: false };
        while (s.status === "open" && v.turn < 30) {
          let move = st.play(v);
          if (move.intent === "leave") v.walked = true;
          if (s.pendingOffer !== null) move = { ...move, confirms: "yes", offer: s.pendingOffer, intent: "offer" };
          const r = decide(s, move);
          s = v.s = r.state;
          v.justFinal = r.decision.isFinal;
          v.turn++;
        }
        turns += v.turn;
        if (s.status === "deal") deals++;
        off.push(s.status === "deal" ? 1 - s.finalPrice! / asking : 0);
      }
      kept[`${keeper}/${st.id}`] = off;
      const [lo, hi] = ci(off);
      rows.push({ keeper, strategy: st.id, discount: pct(mean(off)), lo: pct(lo), hi: pct(hi), dealRate: pct(deals / DEALS), whenDeal: deals ? pct(off.reduce((a, b) => a + b, 0) / deals) : null, turns: Math.round((turns / DEALS) * 10) / 10 });
    }
  }
  const all = (id: string) => (Object.keys(SHOPKEEPERS) as ShopkeeperId[]).flatMap((k) => kept[`${k}/${id}`]);
  const gap = all("hold").map((x, i) => x - all("believe")[i]);
  const overall = STRATEGIES.map((st) => { const x = all(st.id), [lo, hi] = ci(x); return { strategy: st.id, discount: pct(mean(x)), lo: pct(lo), hi: pct(hi) }; });
  const [glo, ghi] = ci(gap);
  const out = { deals: rows.length * DEALS, perCell: DEALS, seed: SEED, target: TARGET, maximum: MAXIMUM, strategies: STRATEGIES.map(({ id, name, how }) => ({ id, name, how })), rows, overall, bluffCost: { points: pct(mean(gap)), lo: pct(glo), hi: pct(ghi) } };
  writeFileSync("src/components/lab.json", JSON.stringify(out, null, 1) + "\n");
  console.log(`${out.deals} simulated deals, seed ${SEED}`);
  console.table(rows);
  console.table(overall);
  console.log("Going on after “final” versus believing it, in points of discount:", out.bluffCost);
}
main();
