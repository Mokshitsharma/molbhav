import type { Language } from "@/lib/engine/reply";
import type { TurnRecord } from "@/lib/engine/score";
import type { DealState, ShopkeeperId } from "@/lib/engine/types";

export interface Session {
  deal: DealState;
  lang: Language;
  /** Last few lines only, to keep the model in context. */
  recent: { who: "buyer" | "shopkeeper"; text: string }[];
  /** What each buyer line did, for the scorecard. */
  turns: TurnRecord[];
  /** Names the deal in a voice agent call. */
  call?: string;
  /** Replayed from a missed bluff, so it never counts as an attempt or a challenge result. */
  replay?: true;
}

export interface SpeechTicket {
  text: string;
  /** "whisper" is the copilot speaking to the shopper, "buyer" the customer when the visitor sells. */
  keeper: ShopkeeperId | "whisper" | "buyer";
  lang: Language;
}

export const SESSION_TTL = 60 * 60;
/** A challenge link works for a week. */
export const CHALLENGE_TTL = 7 * 24 * 60 * 60;
export const SPEECH_TTL = 5 * 60;
