/**
 * Asks Prism about the pressure in every "final" line and saves the answers, so the bluff meter can be
 * fitted without new calls. Give the split: dev for tuning, test once at the end.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { sarvam } from "@/lib/sarvam/client";
import { PRESSURE_QUESTION } from "@/lib/sarvam/prism";

const split = process.argv[2] === "test" ? "test" : "dev";
const rows = JSON.parse(readFileSync("evals/bluff-sim.json", "utf8"))[split] as { state: Record<string, unknown> }[];

async function main() {
  const answers = await Promise.all(rows.map(async (r, i) => {
    await new Promise((d) => setTimeout(d, i * 300));
    const res = await sarvam().decisions.create({ model: "sarvam-prism", state: r.state, questions: { pressure: PRESSURE_QUESTION } }, { timeoutInSeconds: 20, maxRetries: 3 });
    if (res.answers.pressure.type !== "noul") throw new Error("Unexpected Prism answer");
    return res.answers.pressure.noul;
  }));
  writeFileSync(`evals/results/pressure-${split}.json`, JSON.stringify(answers) + "\n");
  console.log(split, answers.length);
}
main().catch((e) => { console.error(e instanceof Error ? e.message.slice(0, 400) : e); process.exitCode = 1; });
