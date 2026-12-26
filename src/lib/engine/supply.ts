/**
 * A shop owner buying stock from a company. The price is for one piece, margins are slim and the
 * order is big, so a rupee matters. A deal with a `quantity` is a stock deal; without one it is a normal purchase.
 */
export const MIN_PIECES = 2;
export const MAX_PIECES = 100_000;
export const MIN_RATE = 2;
export const MAX_RATE = 100_000;

/** Company prices move about 40% as far as shop prices, so everything measured against the first price shrinks with them. A game setting. */
export const SQUEEZE = 0.4;
export const squeeze = (quantity: number | undefined) => (quantity ? SQUEEZE : 1);

/** Whole rupees, or 50 paise when one piece costs under ₹100. Halves are exact in binary, so sums stay exact. */
export function rateStep(rate: number): number {
  return rate < 100 ? 0.5 : rate <= 1_000 ? 1 : rate <= 5_000 ? 5 : 50;
}
export const isRate = (n: number) => n >= MIN_RATE && n <= MAX_RATE && Number.isInteger(n * 2);
