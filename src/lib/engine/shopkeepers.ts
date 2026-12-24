import type { Shopkeeper, ShopkeeperId } from "./types";

/**
 * Practice characters. The floor ranges are game settings, not market data.
 */
export const SHOPKEEPERS: Record<ShopkeeperId, Shopkeeper> = {
  friendly: {
    id: "friendly",
    name: "Sunita didi",
    gender: "f",
    bluffRate: 0.35,
    habit: "rapport",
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
    gender: "m",
    bluffRate: 0.45,
    habit: "loss",
    style: "dry, proud and unhurried; talks about quality; gives way slowly",
    patience: 6,
    floorRange: [0.74, 0.86],
    concession: 0.25,
    decay: 0.95,
    favourites: ["competing_quote", "defect"],
  },
  fast: {
    id: "fast",
    name: "Raju bhai",
    gender: "m",
    bluffRate: 0.6,
    habit: "hurry",
    style: "fast-talking salesman; short punchy lines; always in a hurry to close",
    patience: 7,
    floorRange: [0.72, 0.82],
    concession: 0.38,
    decay: 0.75,
    favourites: ["cash", "bulk"],
  },
};
