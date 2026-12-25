import { nextOffer } from "./coach";
import { isRegional, usesHindi, type Language } from "./languages";
import native from "./native-lines.json";
import { formatRupees, parseAmounts } from "./numbers";

/** A real shop. Prices here are what the user typed or what was heard. */
export interface CopilotState {
  item: string;
  quoted: number;
  target: number;
  /** Hard ceiling. No suggestion may go above it. */
  max: number;
  current: number;
  lastOffer: number | null;
  /** The last suggested offer, until the user says they used it. */
  suggested: number | null;
  heard: string[];
  /** Missing means Hinglish. */
  lang?: Language;
  /** The shopkeeper's language, when it is not the shopper's. */
  theirs?: Language;
  openers: number;
}

export type CopilotAction = "offer" | "accept" | "hold" | "walk";
export interface CopilotMove { action: CopilotAction; price: number | null; why: string; line: string }

const OPENERS_EN = ["Please give it for {p}, I will pay right now.", "Please reduce the price a little. Can you give it for {p}?", "Can we do it for {p}?"];
const OPENERS = ["{p} में दे दीजिए, अभी payment कर देंगे।", "थोड़ा और कम कीजिए, {p} में बात पक्की करते हैं।", "{p} में बात बन सकती है?"];

export function copilotMove(s: CopilotState): CopilotMove {
  const hindi = usesHindi(s.lang ?? "hinglish");
  const say = (t: string, p: number, en: string) => (hindi ? t : en).replace("{p}", formatRupees(p));
  if (s.current <= s.target) {
    return { action: "accept", price: s.current, why: "This is at or below your target.", line: say("ठीक है, {p} में दे दीजिए।", s.current, "Okay, please give it for {p}.") };
  }
  if (s.lastOffer === null || s.lastOffer < s.target) {
    const p = Math.min(s.max, nextOffer({ currentPrice: s.current, targetPrice: s.target, lastOffer: s.lastOffer, usedTactics: [] }));
    return { action: "offer", price: p, why: "Below your target, so you have room to move up.", line: say(OPENERS[s.openers % OPENERS.length], p, OPENERS_EN[s.openers % OPENERS_EN.length]) };
  }
  if (s.lastOffer < s.max) {
    const r = s.max >= 5000 ? 100 : s.max >= 1000 ? 50 : s.max >= 200 ? 10 : 1;
    const half = Math.ceil((s.lastOffer + (Math.min(s.max, s.current) - s.lastOffer) / 2) / r) * r;
    const p = Math.min(s.max, s.current, Math.max(s.lastOffer, half));
    if (p > s.lastOffer) return { action: "offer", price: p, why: "Above your target but within your maximum.", line: say("आप भी थोड़ा कम कीजिए, {p} में कर लेते हैं।", p, "Please reduce the price a little too. Let us agree on {p}.") };
  }
  if (s.current <= s.max) return { action: "accept", price: s.current, why: "Within your maximum. Your call.", line: say("चलिए, {p} में कर दीजिए।", s.current, "All right, {p} it is.") };
  return { action: "walk", price: null, why: "Still above your maximum. Walking away is a good move.", line: hindi ? "रहने दीजिए, फिर कभी आएँगे। धन्यवाद।" : "Let it be, I will come another time. Thank you." };
}

/**
 * Things the shopper cannot honestly say: invented quotes or faults, threats,
 * and "this is my limit" or "final" while they still have room below their maximum.
 */
const LIES = /(दूसर[ीे] (दुकान|shop)|बगल वाल|other shop|another shop|online|amazon|flipkart|खराब|scratch|police|पुलिस|complaint|broken|defective|damaged)/i;
const LIMIT = /(बस इतना|इतना ही|इससे ज़्यादा|इससे ज्यादा|इससे ऊपर|से ज़्यादा नहीं|से ज्यादा नहीं|budget|बजट|last price|final|फ़ाइनल|फाइनल|आख़िरी|आखिरी|मेरे पास|हमारे पास|can't go|cannot go|\bonly\b|at most|maximum|limit)/i;

export function honestLine(line: string, move: CopilotMove, max: number): boolean {
  if (LIES.test(line)) return false;
  return !LIMIT.test(line) || (move.price !== null && move.price >= max);
}

/** What to ask before the phone listens, in the shopkeeper's language. */
export const consentLine = (lang: Language): string =>
  isRegional(lang) ? native[lang].f.consent : lang === "en" ? "I am using my phone to help me understand our talk. Is that okay?" : "भैया, phone से बात समझने में help ले रहे हैं, ठीक है?";

/** "Not one rupee less than 4,000" names one price, not two. */
const ONE_RUPEE = /(?<![\d,.\p{L}\p{M}])(?:₹\s?1(?![\d,.])|(?:₹\s?)?(?:1|एक|ek|one|a single)\s+(?:रुपया|रुपये|रुपए|रूपया|रुपैया|पैसा|rupaya|rupaiya|rupee|paisa))(?:\s+(?:भी|bhi))?\s+(?:कम|kam|less|lower)(?![\p{L}\p{M}])/giu;
export const withoutOneRupee = (text: string) => text.replace(ONE_RUPEE, " ");

/**
 * The seller's new price from their words. Returns "unclear" instead of
 * guessing, and null when they named no price.
 */
export function heardPrice(text: string, s: Pick<CopilotState, "current" | "quoted">): number | null | "unclear" {
  const found = parseAmounts(withoutOneRupee(text));
  if (!found.length) return null;
  const likely = found.filter((a) => !a.ambiguous && a.value <= s.quoted * 1.5 && a.value >= s.quoted * 0.2);
  const unique = [...new Set(likely.map((a) => Math.round(a.value)))];
  if (unique.length === 1 && likely.length === found.length) return unique[0];
  return "unclear";
}
