/**
 * The held-out test for the bluff meter. The wording and the calibration were
 * chosen on the development split; run this once per frozen choice.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { BLUFF_FIT, calibrate } from "@/lib/engine/calibrate";
import { sarvam } from "@/lib/sarvam/client";
import { BLUFF_QUESTION } from "@/lib/sarvam/prism";

interface Row { bluff: boolean; keeper: string; tell: string; state: Record<string, unknown> & { conversation: { who: string; text: string }[] } }
const { dev, test } = JSON.parse(readFileSync("evals/bluff-sim.json", "utf8")) as { dev: Row[]; test: Row[] };

/** Keyword baseline: does the last line contain a pressure word? Rates learned on dev. */
const PRESSURE = /(जल्दी|customer|ग्राहक|अभी|नुकसान|घाटा|loss|profit|मार्जिन|margin|कमाई|बचता|परिवार|घर|बेटा|beta|अपना|अपने|भाई|दीदी|jaldi|nuksan)/i;
const last = (r: Row) => r.state.conversation.filter((t) => t.who === "shopkeeper").at(-1)?.text ?? "";
const rate = (hit: boolean) => { const xs = dev.filter((r) => PRESSURE.test(last(r)) === hit); return (xs.filter((r) => r.bluff).length + 1) / (xs.length + 2); };

function score(name: string, ps: number[]) {
  const ys = test.map((r) => Number(r.bluff));
  const brier = ps.reduce((a, p, i) => a + (p - ys[i]) ** 2, 0) / ps.length;
  const recall = (y: number) => ps.filter((p, i) => ys[i] === y && (p >= 0.5) === (y === 1)).length / ys.filter((v) => v === y).length;
  let auc = 0, n = 0;
  ps.forEach((a, i) => ps.forEach((b, j) => { if (ys[i] === 1 && ys[j] === 0) { n++; auc += a > b ? 1 : a === b ? 0.5 : 0; } }));
  return { name, brier: +brier.toFixed(3), accuracy: +(ps.filter((p, i) => (p >= 0.5) === (ys[i] === 1)).length / ps.length).toFixed(3), bluffsCaught: +recall(1).toFixed(3), honestCaught: +recall(0).toFixed(3), auc: +(auc / n).toFixed(3) };
}

async function main() {
  const raw = await Promise.all(test.map(async (r, i) => {
    await new Promise((d) => setTimeout(d, i * 520));
    const res = await sarvam().decisions.create({ model: "sarvam-prism", state: r.state, questions: { bluff: BLUFF_QUESTION } }, { timeoutInSeconds: 20, maxRetries: 2 });
    if (res.answers.bluff.type !== "noul") throw new Error("Unexpected Prism answer");
    return res.answers.bluff.noul;
  }));
  const base = dev.filter((r) => r.bluff).length / dev.length;
  const [hit, miss] = [rate(true), rate(false)];
  const rows = [
    score("Always the average rate", test.map(() => base)),
    score("Keyword rule", test.map((r) => (PRESSURE.test(last(r)) ? hit : miss))),
    score("Prism, as returned", raw),
    score("Prism, calibrated (used in the app)", raw.map(calibrate)),
  ];
  console.table(rows);
  const md = [
    "# Bluff meter, held-out test", "",
    `Run ${new Date().toISOString()}. ${test.length} times a simulated shopkeeper said "final", ${test.filter((r) => r.bluff).length} of them bluffs, from deals not used for tuning.`,
    `The wording and the calibration (${JSON.stringify(BLUFF_FIT)}) were picked on ${dev.length} separate claims.`, "",
    "| Method | Brier (lower is better) | Accuracy | Bluffs caught | Honest finals caught | AUC |", "|---|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.name} | ${r.brier} | ${r.accuracy} | ${r.bluffsCaught} | ${r.honestCaught} | ${r.auc} |`), "",
    "These are the app's own shopkeepers, whose tells are designed into the game and described to Prism. This says nothing about real shopkeepers.", "",
  ].join("\n");
  writeFileSync("evals/results/bluff-meter.md", md);
  writeFileSync("evals/results/bluff-meter.json", JSON.stringify({ rows, raw: raw.map((p, i) => ({ p, bluff: test[i].bluff, tell: test[i].tell })) }));
}
main().catch((e) => { console.error(e instanceof Error ? e.message.slice(0, 400) : e); process.exitCode = 1; });
