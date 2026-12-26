import type { FinalFacts } from "@/lib/engine/bluff";
import type { ShopkeeperId } from "@/lib/engine/types";

export interface Row {
  bluff: boolean;
  keeper: ShopkeeperId;
  tell: string;
  state: { seller_prices_so_far: number[]; conversation: { who: string; text: string }[] };
}

export const factsOf = (r: Row): FinalFacts => ({ shopkeeperId: r.keeper, askingPrice: r.state.seller_prices_so_far[0], price: r.state.seller_prices_so_far.at(-1)! });

export const chanceOf = (x: number[], w: number[]) => 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * w[i], 0)));

/** Logistic regression by gradient descent, with a small pull towards zero on everything but the base. */
export function fit(xs: number[][], ys: boolean[]): number[] {
  let w = xs[0].map(() => 0);
  for (let t = 0; t < 20_000; t++) {
    const g = w.map((v, j) => (j ? v : 0));
    xs.forEach((x, i) => { const e = chanceOf(x, w) - Number(ys[i]); x.forEach((v, j) => { g[j] += e * v; }); });
    w = w.map((v, j) => v - (g[j] * 0.4) / xs.length);
  }
  return w;
}
