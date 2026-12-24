/** Compares question wordings on the development split. Never reads the test split. */
import { readFileSync, writeFileSync } from "node:fs";
import { sarvam } from "@/lib/sarvam/client";
import { VARIANTS } from "./prism-variants";

interface Row { bluff: boolean; keeper: string; tell: string; state: Record<string, unknown> }
const rows = (JSON.parse(readFileSync("evals/bluff-sim.json", "utf8")) as { dev: Row[] }).dev;

async function main() {
  const p: Record<string, number>[] = await Promise.all(rows.map(async (r, i) => {
    await new Promise((d) => setTimeout(d, i * 560));
    const questions = Object.fromEntries(VARIANTS.map((v) => [v.id, { type: "noul" as const, instructions: (v.context ? v.context + "\n\n" : "") + v.instructions, criteria: { true: v.yes, false: v.no } }]));
    const res = await sarvam().decisions.create({ model: "sarvam-prism", state: r.state, questions }, { timeoutInSeconds: 20, maxRetries: 2 });
    return Object.fromEntries(Object.entries(res.answers).map(([k, a]) => [k, a.type === "noul" ? a.noul : NaN]));
  }));
  writeFileSync("evals/results/prism-dev.json", JSON.stringify(rows.map((r, i) => ({ bluff: r.bluff, tell: r.tell, keeper: r.keeper, p: p[i] }))));
  const base = rows.filter((r) => r.bluff).length / rows.length;
  console.log(`dev ${rows.length}, bluffs ${base.toFixed(2)}, base-rate Brier ${(base * (1 - base)).toFixed(3)}`);
  for (const v of VARIANTS) {
    const xs = rows.map((r, i) => ({ y: Number(r.bluff), p: p[i][v.id] }));
    const brier = xs.reduce((a, x) => a + (x.p - x.y) ** 2, 0) / xs.length;
    const acc = xs.filter((x) => (x.p >= 0.5) === (x.y === 1)).length / xs.length;
    const pos = xs.filter((x) => x.y), neg = xs.filter((x) => !x.y);
    let auc = 0;
    for (const a of pos) for (const b of neg) auc += a.p > b.p ? 1 : a.p === b.p ? 0.5 : 0;
    const mean = (q: { p: number }[]) => (q.reduce((a, x) => a + x.p, 0) / q.length).toFixed(2);
    console.log(v.id.padEnd(16), "brier", brier.toFixed(3), "acc", acc.toFixed(2), "auc", (auc / pos.length / neg.length).toFixed(3), "mean bluff/real", mean(pos), mean(neg));
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message.slice(0, 400) : e); process.exitCode = 1; });
