import { nextOffer } from "./coach";

/**
 * First lines the buyer can tap: ask, offer, give a reason. They claim nothing about other shops,
 * cash or loyalty. "More than I planned" is true, because the target is always below the asking price.
 */
export const STARTERS = ["Please reduce the price a little.", "Please give it for {price}.", "This is more than I planned to spend."];
/** Hinglish has English menus, so its lines are here and not in src/ui. */
export const HINGLISH_STARTERS = ["थोड़ा कम कीजिए ना।", "{price} में दे दीजिए।", "यह मेरे budget से ज़्यादा है।"];

/** From the buyer's own numbers only. The floor is not known here. */
export const firstOffer = (askingPrice: number, targetPrice: number, quantity?: number) =>
  nextOffer({ currentPrice: askingPrice, targetPrice, lastOffer: null, usedTactics: [], quantity });
