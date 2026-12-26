export type ShopkeeperId = "friendly" | "stubborn" | "fast";

export const INTENTS = ["offer", "ask_discount", "accept", "leave", "question", "greeting", "off_topic"] as const;
export type Intent = (typeof INTENTS)[number];

export const TACTICS = ["none", "competing_quote", "bulk", "bundle", "remove_fee", "cash", "loyalty", "defect"] as const;
export type Tactic = (typeof TACTICS)[number];

export interface Shopkeeper {
  id: ShopkeeperId;
  name: string;
  gender: "f" | "m";
  style: string;
  patience: number;
  /** Hidden floor as a share of the asking price. */
  floorRange: [number, number];
  /** Share of the remaining gap given up in the first concession. */
  concession: number;
  /** Each concession is this fraction of the size of the one before. */
  decay: number;
  favourites: Tactic[];
  /** How often they say "final" while they still have room. */
  bluffRate: number;
  /** The pressure this shopkeeper falls back on. */
  habit: Exclude<Tell, "calm">;
}

/** How a "final" is delivered. Pressure is more common in a bluff, but not certain. */
export const TELLS = ["calm", "hurry", "loss", "rapport"] as const;
export type Tell = (typeof TELLS)[number];

/** One time the shopkeeper said "this is final". */
export interface FinalClaim {
  round: number;
  price: number;
  /** Server-only until the deal closes: they still had room to go lower. */
  bluff: boolean;
  tell: Tell;
}

export type Status = "open" | "deal" | "shopkeeper_left" | "buyer_left";

export interface DealState {
  shopkeeperId: ShopkeeperId;
  item: string;
  /** Pieces ordered, when a shop owner buys stock. Every price is then for one piece. */
  quantity?: number;
  askingPrice: number;
  /** Set by the user. Never used to choose the floor. */
  targetPrice: number;
  /** Server-only. Must not reach the browser or the language model. */
  floor: number;
  /** Drives when the shopkeeper bluffs, so a deal can be replayed exactly. */
  seed: number;
  claims: FinalClaim[];
  currentPrice: number;
  patience: number;
  round: number;
  concessions: number[];
  usedTactics: Tactic[];
  lastOffer: number | null;
  /** Amount awaiting a yes/no from the buyer. */
  pendingOffer: number | null;
  calledBack: boolean;
  status: Status;
  finalPrice: number | null;
}

export interface BuyerMove {
  intent: Intent;
  tactic: Tactic;
  offer: number | null;
  /** The amount was not clear enough to act on. */
  offerUnclear?: boolean;
  /** Stock deals only: "one rupee less". How much to take off the rate now, which is not an offer. */
  takeOff?: number;
  /** Reply to "did you say X?" */
  confirms?: "yes" | "no" | null;
}

export type Action = "accept" | "counter" | "hold" | "walk_away" | "clarify" | "buyer_left";

export interface Decision {
  action: Action;
  /** The only price the shopkeeper may say. Null means say no price. */
  price: number | null;
  /** The shopkeeper says this is their last price. It may be a bluff. */
  isFinal: boolean;
  /** Set only when isFinal. */
  tell: Tell | null;
  reason:
    | "met_price" | "good_offer" | "conceded" | "called_back" | "too_low" | "went_backwards" | "at_limit"
    | "name_a_price" | "confirm_amount" | "small_talk" | "out_of_patience" | "out_of_rounds" | "buyer_walked";
}
