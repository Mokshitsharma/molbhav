import { parseAmounts, suggestScaled } from "./numbers";
import type { BuyerMove, Intent, Tactic } from "./types";

const YES = /(^|\s)(haan|han|haa|ha|ji|yes|yeah|yep|sahi|bilkul|correct|हां|हाँ|हा|जी|सही|बिल्कुल|बिलकुल)(?=\s|$)/;
const NO = /(^|\s)(nahi|nahin|nai|na|no|nope|galat|नहीं|नही|ना|गलत)(?=\s|$)/;

const TACTIC_WORDS: [Tactic, RegExp][] = [
  ["competing_quote", /(dusr[aei]|doosr[aei]|bagal|samne wal|online|amazon|flipkart|other shop|another shop|elsewhere|दूसर|बगल|सामने वाल|ऑनलाइन)/],
  ["bulk", /(bulk|zyada le|jyada le|(do|teen|char|2|3|4) piece|दो पीस|तीन पीस|ज्यादा ल|थोक)/],
  ["bundle", /(saath me|sath me|free de|combo|bundle|throw in|साथ में|फ्री|कॉम्बो)/],
  ["remove_fee", /(delivery|installation|packing|charge|fee|डिलीवरी|इंस्टॉलेशन|पैकिंग|चार्ज)/],
  ["cash", /(cash|nakad|upi|abhi pay|कैश|नकद|अभी पेमेंट)/],
  ["loyalty", /(purana customer|purane customer|hamesha|regular|har baar|पुराना ग्राहक|पुराने ग्राहक|हमेशा|रेगुलर|हर बार)/],
  ["defect", /(scratch|kharab|defect|purana model|old model|dent|स्क्रैच|खराब|पुराना मॉडल|डेंट)/],
];

/** Every reason a line touches, by keyword. */
export const pointsIn = (text: string): Tactic[] => { const t = clean(text); return TACTIC_WORDS.filter(([, re]) => re.test(t)).map(([tactic]) => tactic); };

export interface RawIntent {
  intent: Intent;
  tactic: Tactic;
  /** Rupees the buyer offers, or null. */
  offer: number | null;
}

const clean = (t: string) => t.normalize("NFD").replace(/\u093c/g, "").normalize("NFC").toLowerCase().replace(/[.,!?।]/g, " ");

/**
 * Two hearings of one clip, in the buyer's language and in English. If both contain
 * a price and none match, someone misheard, so the shopkeeper should ask.
 */
export function hearingsDiffer(native: string, english: string, from = 100): boolean {
  const prices = (s: string) => parseAmounts(s, { strict: true }).map((a) => a.value).filter((v) => v >= from);
  const a = prices(native), b = prices(english);
  return a.length > 0 && b.length > 0 && !a.some((v) => b.includes(v));
}

interface Context { currentPrice: number; pendingOffer: number | null; /** Set when a shop owner buys stock. */ quantity?: number }

/**
 * toMove for any language. Our number parser reads Hindi and English, so other languages
 * are read from their English hearing. A disagreement makes the shopkeeper ask.
 */
export function understand(text: string, english: string | null, raw: RawIntent, ctx: Context): BuyerMove {
  const move = toMove(english || text, raw, ctx);
  return english && move.offer !== null && hearingsDiffer(text, english, ctx.quantity ? 1 : 100) ? { ...move, offerUnclear: true } : move;
}

/** Keyword reader used when the language model is unavailable. */
export function heuristicIntent(transcript: string): RawIntent {
  const t = clean(transcript);
  const tactic = TACTIC_WORDS.find(([, re]) => re.test(t))?.[0] ?? "none";
  const amounts = parseAmounts(transcript);
  const has = (re: RegExp) => re.test(t);
  let intent: Intent = "off_topic";
  if (amounts.length) intent = "offer";
  else if (has(/(rehne do|rahne do|chalta hu|chalte hai|jaa? raha|jaa? rahi|nahi chahiye|nahi lena|leaving|leave it|let it be|going now|don't want|do not want|no thanks|रहने दो|चलता हू|चलती हू|जा रह|नहीं चाहिए|नही चाहिए|नहीं लेना)/)) intent = "leave";
  else if (has(/(kam kar|kam ho|kam me|discount|zyada hai|jyada hai|mehnga|mahanga|mehenga|last price|best price|lower|cheaper|expensive|costly|reduce|too much|less price|कम कर|कम हो|कम में|डिस्काउंट|ज्यादा है|महंगा|लास्ट प्राइस)/)) intent = "ask_discount";
  else if (has(/(^|\s)(done|deal|manzoor|pack kar|le leta|le leti|le lunga|le lungi|i'll take it|i will take it|pack it|agreed|डन|डील|मंजूर|पैक कर|ले लेता|ले लेती|ले लूंगा|ले लूंगी)/)) intent = "accept";
  else if (has(/(namaste|namaskar|hello|hi |नमस्ते|नमस्कार|हेलो|हैलो)/)) intent = "greeting";
  else if (tactic !== "none") intent = "ask_discount";
  else if (/[?]/.test(transcript) || has(/(kya|kitna|kaisa|kaun|warranty|guarantee|क्या|कितना|कितने|कैसा|कौन|वारंटी|गारंटी)/)) intent = "question";
  return { intent, tactic, offer: amounts.length === 1 && !amounts[0].ambiguous ? amounts[0].value : null };
}

/** "कम", "less", "off": the number is how much to take off, not the price. */
const TAKE_OFF = /(kam|kum|less|off|reduce|lower|cut|down|ghata|कम|घटा)/;

/**
 * "एक रुपया कम कीजिए" on a rate for one piece asks for one rupee less. Returns how much, or null.
 * In a normal shop nobody argues over so little, so it is only read this way for stock.
 */
function takenOff(t: string, value: number, ctx: Context): number | null {
  return ctx.quantity && value > 0 && value <= ctx.currentPrice * 0.2 && TAKE_OFF.test(t) ? value : null;
}

/**
 * Turn the model's reading into an engine move. The model picks which spoken
 * number is the offer, but a number that was not spoken is never used.
 */
export function toMove(transcript: string, raw: RawIntent, ctx: Context): BuyerMove {
  const t = clean(transcript);
  const amounts = parseAmounts(transcript);
  let confirms: BuyerMove["confirms"] = null;
  if (ctx.pendingOffer !== null) confirms = NO.test(t) ? "no" : YES.test(t) ? "yes" : null;

  const move: BuyerMove = { intent: raw.intent, tactic: raw.tactic, offer: null, confirms };
  if (amounts.length === 1 && raw.intent !== "leave") {
    const takeOff = takenOff(t, amounts[0].value, ctx);
    if (takeOff !== null) return { ...move, intent: "ask_discount", takeOff };
  }
  if (raw.intent !== "offer" && raw.intent !== "accept") return move;

  if (amounts.length === 0) {
    // The model heard a number we cannot find in the words: ask, do not guess.
    if (raw.offer) move.offerUnclear = true;
    return move;
  }

  // "साढ़े अठारह में दीजिए" is 18.50 for one piece, not a price with its hundreds left out.
  if (ctx.quantity && amounts.length === 1 && amounts[0].ambiguous && amounts[0].value >= ctx.currentPrice * 0.5) amounts[0].ambiguous = false;

  const spoken = amounts.find((a) => a.value === raw.offer) ?? (amounts.length === 1 ? amounts[0] : null);
  if (!spoken) return { ...move, offerUnclear: true };

  const mismatch = raw.offer !== null && raw.offer !== spoken.value;
  // Only "35" or "saadhe teen" can be missing a scale. "Dhai sau" is a full amount.
  const mayRescale = spoken.ambiguous || (spoken.value < 100 && ctx.pendingOffer === null);
  const scaled = mayRescale && spoken.value < ctx.currentPrice * 0.1 ? suggestScaled(spoken.value, ctx.currentPrice) : null;
  if (scaled !== null) return { ...move, offer: scaled, offerUnclear: true };
  if (spoken.ambiguous || mismatch) return { ...move, offer: spoken.ambiguous ? null : spoken.value, offerUnclear: true };
  return { ...move, offer: spoken.value };
}
