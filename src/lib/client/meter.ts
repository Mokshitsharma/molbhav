/** What the bluff meter shows. Whether she said "final" comes from the engine, never from a guess. */
export interface Meter {
  /** The needle, 0 to 100. */
  percent: number | null;
  /** The needle is from an earlier "final". */
  old: boolean;
  /** Which pressure to name under the bar. */
  tactic: string | null;
}

export function meter(saidFinal: boolean, read: { bluff: number | null; tactic: string | null } | null, lastFinal: number | null): Meter {
  const now = saidFinal && read?.bluff != null ? Math.round(read.bluff * 100) : null;
  // Prism may hear "final price" pressure in a line that never said it.
  const tactic = read?.tactic && read.tactic !== "plain" && (saidFinal || read.tactic !== "final_price") ? read.tactic : null;
  return { percent: now ?? lastFinal, old: now === null && lastFinal !== null, tactic };
}
