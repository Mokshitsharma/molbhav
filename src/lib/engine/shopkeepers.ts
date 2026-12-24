import type { Shopkeeper, ShopkeeperId } from "./types";

/**
 * Practice characters. The floor ranges are game settings, not market data.
 */
export const SHOPKEEPERS: Record<ShopkeeperId, Shopkeeper> = {
  friendly: {
    id: "friendly",
    name: "Sunita didi",
    style: "warm, chatty and motherly; calls the buyer beta; enjoys bargaining",
    patience: 9,
    floorRange: [0.68, 0.78],
    concession: 0.34,
    decay: 0.9,
    favourites: ["loyalty", "bundle"],
  },
  stubborn: {
    id: "stubborn",
    name: "Gupta ji",
    style: "dry, proud and unhurried; talks about quality; gives way slowly",
    patience: 6,
    floorRange: [0.8, 0.88],
    concession: 0.18,
    decay: 0.85,
    favourites: ["competing_quote", "defect"],
  },
  fast: {
    id: "fast",
    name: "Raju bhai",
    style: "fast-talking salesman; short punchy lines; always in a hurry to close",
    patience: 7,
    floorRange: [0.72, 0.82],
    concession: 0.45,
    decay: 0.6,
    favourites: ["cash", "bulk"],
  },
};
