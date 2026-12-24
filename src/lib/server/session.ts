import type { Language } from "@/lib/engine/reply";
import type { DealState, ShopkeeperId } from "@/lib/engine/types";

export interface Session {
  deal: DealState;
  lang: Language;
  /** Last few lines only, to keep the model in context. */
  recent: { who: "buyer" | "shopkeeper"; text: string }[];
}

export interface SpeechTicket {
  text: string;
  keeper: ShopkeeperId;
  lang: Language;
}

export const SESSION_TTL = 60 * 60;
export const SPEECH_TTL = 5 * 60;
