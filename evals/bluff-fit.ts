/** Fits the bluff meter's weights on the tuning claims. No calls: it reads the saved Prism answers. Copy the output to src/lib/engine/bluff.ts. */
import { readFileSync } from "node:fs";
import { features } from "@/lib/engine/bluff";
import { factsOf, fit, type Row } from "./bluff-rows";

const { dev } = JSON.parse(readFileSync("evals/bluff-sim.json", "utf8")) as { dev: Row[] };
const pressure = JSON.parse(readFileSync("evals/results/pressure-dev.json", "utf8")) as number[];
const w = fit(dev.map((r, i) => features(factsOf(r), pressure[i])), dev.map((r) => r.bluff));
console.log("base, pressure, drop, stubborn, fast:", w.map((v) => +v.toFixed(2)).join(", "));
