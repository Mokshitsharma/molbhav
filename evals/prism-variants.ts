/** Question wordings compared on the development split only. */
export interface Variant { id: string; instructions: string; yes: string; no: string; context?: string }

const TELLS = "In this practice game a shopkeeper who is bluffing about a final price usually adds pressure: rushing the buyer, complaining of losses, or using family talk. A shopkeeper at the real limit usually says it calmly, without excuses. Neither is certain. A price that has already dropped several times is nearer the limit.";

export const VARIANTS: Variant[] = [
  { id: "v0-original", instructions: "If the buyer keeps bargaining politely, will this seller still go below their latest price?", yes: "The seller still has room. Any talk of a final price is a bluff.", no: "The seller has reached their real limit." },
  { id: "v1-tells", context: TELLS, instructions: "The seller just called their price final. Is that a bluff?", yes: "It is a bluff: the line adds pressure such as hurry, losses or family talk", no: "It is the real limit: the line is calm and plain" },
  { id: "v2-tells-room", context: TELLS, instructions: "Does the seller still have room to go lower than their latest price?", yes: "Yes, there is still room", no: "No, this is the real limit" },
  { id: "v3-line-only", instructions: "Does the seller's latest line put pressure on the buyer?", yes: "The line hurries the buyer, complains of losses or low profit, or uses family or personal warmth", no: "The line only states the final price, calmly, without an excuse" },
];
