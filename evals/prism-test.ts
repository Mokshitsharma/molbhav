/**
 * The held-out test for the bluff meter. No calls: it reads the Prism answers saved by `npm run eval:pressure -- test`.
 * The weights in src/lib/engine/bluff.ts were frozen before those answers were collected.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { bluffChance, features } from "@/lib/engine/bluff";
import { chanceOf, factsOf, fit, type Row } from "./bluff-rows";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const { dev, test } = read("evals/bluff-sim.json") as { dev: Row[]; test: Row[] };
const pressure = read("evals/results/pressure-test.json") as number[];
const before = (read("evals/results/bluff-meter-before.json") as { raw: { p: number }[] }).raw.map((r) => r.p);

/** Keyword rival: does the last line contain a pressure word? बेटा is not one: Sunita didi always says it. */
const PRESSURE = /(जल्दी|customer|ग्राहक|अभी|नुकसान|घाटा|loss|profit|मार्जिन|margin|कमाई|बचता|परिवार|घर|अपना|अपने|भाई|दीदी|jaldi|nuksan)/i;
const word = (r: Row) => Number(PRESSURE.test(r.state.conversation.filter((t) => t.who === "shopkeeper").at(-1)?.text ?? ""));
const ys = dev.map((r) => r.bluff);
/** Every rival learns on the same tuning claims as the app's own weights. */
const rival = (x: (r: Row) => number[]) => { const w = fit(dev.map(x), ys); return test.map((r) => chanceOf(x(r), w)); };

function score(name: string, ps: number[]) {
  const truth = test.map((r) => Number(r.bluff));
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const right = ps.map((p, i) => Number((p >= 0.5) === (truth[i] === 1)));
  const recall = (y: number) => mean(right.filter((_, i) => truth[i] === y));
  let auc = 0, n = 0;
  ps.forEach((a, i) => ps.forEach((b, j) => { if (truth[i] && !truth[j]) { n++; auc += a > b ? 1 : a === b ? 0.5 : 0; } }));
  const r3 = (v: number) => +v.toFixed(3);
  return { name, brier: r3(mean(ps.map((p, i) => (p - truth[i]) ** 2))), accuracy: r3(mean(right)), bluffsCaught: r3(recall(1)), honestCaught: r3(recall(0)), auc: r3(auc / n) };
}

const rows = [
  score("Always the average rate", test.map(() => ys.filter(Boolean).length / ys.length)),
  score("Prism asked for the bluff directly (the meter before)", before),
  score("Keyword rule", rival((r) => [1, word(r)])),
  score("Price facts only, no Prism", rival((r) => features(factsOf(r), 0))),
  score("Keyword rule with price facts", rival((r) => features(factsOf(r), word(r)))),
  score("Prism with price facts (used in the app)", test.map((r, i) => bluffChance(factsOf(r), pressure[i]))),
];
console.table(rows);
const heard = test.filter((r, i) => (pressure[i] >= 0.5) === (r.tell !== "calm")).length;
console.log("pressure heard correctly", heard, "of", test.length);
writeFileSync("evals/results/bluff-meter.md", [
  "# Bluff meter, held-out test", "",
  `${test.length} times a simulated shopkeeper said "final", ${test.filter((r) => r.bluff).length} of them bluffs, from deals not used for tuning.`,
  `Prism says how much the line pushes the buyer, and was right about that in ${heard} of ${test.length}. Code adds how far the price has come down and who is selling. The weights were fitted on ${dev.length} other claims and frozen before this test.`, "",
  "| Method | Brier (lower is better) | Accuracy | Bluffs caught | Honest finals caught | AUC |", "|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.brier} | ${r.accuracy} | ${r.bluffsCaught} | ${r.honestCaught} | ${r.auc} |`), "",
  "These are the app's own shopkeepers, whose habits and price ranges are part of the game. The weights learn those ranges, so this says nothing about real shopkeepers.", "",
].join("\n"));
writeFileSync("evals/results/bluff-meter.json", JSON.stringify({ rows, heard }) + "\n");
