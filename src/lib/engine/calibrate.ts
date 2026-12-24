/** Fitted on the development split of evals/bluff-sim.json. See evals/results/bluff-meter.md. */
export const BLUFF_FIT = { a: 1.453, b: 0.148 };

/** Map Prism's raw probability to one that matches how often shopkeepers in this game bluff. */
export function calibrate(p: number): number {
  const q = Math.min(0.99, Math.max(0.01, p));
  return 1 / (1 + Math.exp(-(BLUFF_FIT.a * Math.log(q / (1 - q)) + BLUFF_FIT.b)));
}
