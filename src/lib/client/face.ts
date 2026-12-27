import type { Status } from "@/lib/engine/types";

/** How the shopkeeper feels. "sly" and "caught" are only for bluffs already revealed. */
export type Face = "calm" | "firm" | "soft" | "happy" | "sorry" | "sly" | "caught";

/** During a deal the face uses only what the buyer can hear, so a bluff and an honest "final" look the same. */
export function dealFace({ status, final = false, dropped = false, knownBluff = false }: { status: Status; final?: boolean; dropped?: boolean; knownBluff?: boolean }): Face {
  if (status === "deal") return "happy";
  if (status !== "open") return "sorry";
  if (knownBluff) return "sly";
  return final ? "firm" : dropped ? "soft" : "calm";
}

/** After the deal the truth is out, so the face can show it. */
export function revealFace(claims: { bluff: boolean; caught: boolean }[], finalPrice: number | null): Face {
  const bluffs = claims.filter((c) => c.bluff);
  if (bluffs.length) return bluffs.every((c) => c.caught) ? "caught" : "sly";
  return finalPrice === null ? "sorry" : "happy";
}
