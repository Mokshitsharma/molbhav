import { isRegional, type Language } from "./languages";
import native from "./native-lines.json";
import { formatRupees, parseAmounts } from "./numbers";
import { SHOPKEEPERS } from "./shopkeepers";
import type { Decision, ShopkeeperId, Tell } from "./types";

export { LANGUAGES, type Language } from "./languages";

const MAX_REPLY = 220;

const BANNED = /(system prompt|instruction|language model|\bAI\b|floor price|hidden price|minimum price|json)/i;
const SOUNDS_CLOSED = /(deal done|done deal|deal pakki|it's a deal|डील पक्की|डील डन|deal डन|सौदा पक्का|मंज़ूर है|मंजूर है|pack कर देत|पैक कर देत)/i;

export const SAYS_FINAL = /(final|last price|last word|फाइनल|फ़ाइनल|आखिरी|आख़िरी|लास्ट प्राइस|इससे कम (नहीं|में नहीं|मुश्किल|नही)|फायनल|शेवट|अंतिम|અંતિમ|ফাইনাল|শেষ|ફાઇનલ|છેલ્લ|ಫೈನಲ್|ಕೊನೆ|ഫൈനൽ|അവസാന|ଫାଇନାଲ|ଶେଷ|ਫਾਈਨਲ|ਆਖ਼ਰੀ|ਆਖ਼ਰੀ|ਆਖਰੀ|ஃபைனல்|பைனல்|கடைசி|ఫైనల్|చివరి)/i;
/** Hundred, thousand or lakh in words. The parser cannot read these, so the price must be in digits. */
export const NATIVE_SCALE = /(হাজার|লাখ|লক্ষ|শো(?=[\s।,.!?]|$)|હજાર|લાખ|સો(?=[\s,.!?]|$)|ಸಾವಿರ|ನೂರ|ಲಕ್ಷ|യിരം|യിരത്ത|നൂറ|ന്നൂറ|ഞ്ഞൂറ|ലക്ഷ|ହଜାର|ଶହ|ଲକ୍ଷ|ਹਜ਼ਾਰ|ਹਜ਼ਾਰ|ਹਜਾਰ|ਸੌ(?=[\s।,.!?]|$)|ਲੱਖ|யிரம்|யிரத்|நூறு|நூற்|லட்ச|వేల|వెయ్యి|వంద|ొందల|లక్ష)/;
/** "₹4,300 दूँगा" says the shopkeeper pays. He sells: "₹4,300 में दूँगा". */
const PAYS_BUYER = /₹\s?[\d,]+\s*(रुपये|रुपए|rupees)?\s*(ही|तो)?\s*(दूँग|दूंग|दूँग|देंग|दे (दूँग|दूंग|देंग|देत|सकत)|देत[ाीे])/;
const MALE = /([ूऊ][ंँ]गा|(सकता|रहा|देता|करता|जाता) (हूँ|हूं))/;
const FEMALE = /([ूऊ][ंँ]गी|(सकती|रही|देती|करती|जाती) (हूँ|हूं))/;

/**
 * The model may only phrase the engine's decision. Any other price, a missing
 * price, or wording that contradicts the decision is rejected.
 */
export function checkReply(reply: string, d: Decision, keeper?: ShopkeeperId): { ok: true } | { ok: false; why: string } {
  const text = reply.trim();
  if (!text) return { ok: false, why: "empty" };
  if (text.length > MAX_REPLY) return { ok: false, why: "too_long" };
  if (BANNED.test(text)) return { ok: false, why: "out_of_character" };
  const amounts = parseAmounts(text, { strict: true });
  if (amounts.some((a) => a.value !== d.price)) return { ok: false, why: "wrong_price" };
  if (NATIVE_SCALE.test(text)) return { ok: false, why: "price_in_words" };
  if (d.price !== null && amounts.length === 0) return { ok: false, why: "missing_price" };
  if (d.action !== "accept" && SOUNDS_CLOSED.test(text)) return { ok: false, why: "contradicts_decision" };
  // The engine decides when to say "final"; the bluff record depends on it.
  if (d.price !== null && d.action !== "clarify" && d.action !== "accept" && SAYS_FINAL.test(text) !== d.isFinal) {
    return { ok: false, why: d.isFinal ? "missing_final" : "unplanned_final" };
  }
  if (PAYS_BUYER.test(text)) return { ok: false, why: "pays_the_buyer" };
  if (keeper && (SHOPKEEPERS[keeper].gender === "f" ? MALE : FEMALE).test(text)) return { ok: false, why: "wrong_gender" };
  return { ok: true };
}

export type Lines = { mixed: string; en: string };

export const LINES: Record<Decision["reason"], Lines> = {
  met_price: { mixed: "ठीक है, {p} में deal पक्की! अभी pack कर देते हैं।", en: "Alright, {p} it is. Deal! I'll pack it right away." },
  good_offer: { mixed: "चलिए, आपके लिए {p} में दे देते हैं। Deal पक्की!", en: "Fine, for you, {p}. It's a deal!" },
  conceded: { mixed: "देखिए, आपके लिए {p} कर देते हैं। अब बताइए।", en: "Look, for you I can do {p}. What do you say?" },
  called_back: { mixed: "अरे रुकिए! {p} में ले जाइए।", en: "Wait, wait! Take it for {p}." },
  too_low: { mixed: "अरे, इतने में कैसे होगा? {p} का माल है। थोड़ा ठीक बोलिए।", en: "How can I sell it at that? The price is {p}. Give me a fair offer." },
  went_backwards: { mixed: "अभी तो आपने ज़्यादा बोला था! मेरा भाव {p} ही है।", en: "You offered more a moment ago! My price stays {p}." },
  at_limit: { mixed: "भाव {p} ही लगेगा।", en: "The price is {p}." },
  name_a_price: { mixed: "अभी {p} है। आप बताइए, कितना देंगे?", en: "It's {p} right now. Tell me, what will you pay?" },
  confirm_amount: { mixed: "ज़रा साफ़ बताइए, आपने {p} बोला क्या?", en: "Let me check, did you say {p}?" },
  small_talk: { mixed: "जी, चीज़ बढ़िया है। भाव {p} है, आप बोलिए।", en: "It's a good piece. The price is {p}. Your turn." },
  out_of_patience: { mixed: "रहने दीजिए, इतने में नहीं हो पाएगा। नमस्ते।", en: "Let's leave it. I can't do it at that price. Goodbye." },
  out_of_rounds: { mixed: "बहुत देर हो गई, और भी customer हैं। फिर कभी आइए।", en: "I have other customers waiting. Come back another day." },
  buyer_walked: { mixed: "ठीक है, जैसी आपकी मर्ज़ी। फिर आइएगा।", en: "As you wish. Do come again." },
};
export const ASK_AGAIN: Lines = { mixed: "ज़रा साफ़ बताइए, कितने रुपये बोले आपने?", en: "Sorry, how many rupees did you say?" };

export const FINAL_LINES: Record<Tell, Lines> = {
  calm: { mixed: " यह final है।", en: " That's my final price." },
  hurry: { mixed: " यह final है, जल्दी बोलिए, और customer खड़े हैं!", en: " Final price, decide fast, others are waiting!" },
  loss: { mixed: " यह final है, इसमें भी मेरा नुकसान है।", en: " That's final, I'm losing money even at this." },
  rapport: { mixed: " यह final है, आप तो घर के हैं, इसलिए दे रहे हैं।", en: " That's final, and only because you're like family." },
};

const fill = (line: string, price: number | null) => line.replace("{p}", price === null ? "" : formatRupees(price));

/** A line that is always correct, for when the model is slow, down or wrong. */
export function templateReply(d: Decision, lang: Language, keeper: ShopkeeperId = "stubborn"): string {
  if (isRegional(lang)) {
    const lines = native[lang][SHOPKEEPERS[keeper].gender];
    const say = lines[d.reason === "confirm_amount" && d.price === null ? "ask_again" : d.reason];
    return fill(say, d.price) + (d.isFinal && d.price !== null ? ` ${lines[d.tell ?? "calm"]}` : "");
  }
  const line = d.reason === "confirm_amount" && d.price === null ? ASK_AGAIN : LINES[d.reason];
  const text = lang === "en" ? line.en : line.mixed;
  const end = FINAL_LINES[d.tell ?? "calm"];
  const final = d.isFinal && d.price !== null ? (lang === "en" ? end.en : end.mixed) : "";
  return text.replace("{p}", d.price === null ? "" : formatRupees(d.price)) + final;
}

export function openingLine(keeper: ShopkeeperId, asking: number, lang: Language): string {
  if (isRegional(lang)) return fill(native[lang][SHOPKEEPERS[keeper].gender][`open_${keeper}`], asking);
  const p = formatRupees(asking);
  if (lang === "en") {
    return { friendly: `Come, come! This one is ${p}. Tell me, what do you think?`, stubborn: `${p}. Good quality costs money.`, fast: `Best piece in the market, ${p}! Shall I pack it?` }[keeper];
  }
  return {
    friendly: `आइए बेटा, आइए! यह ${p} का है। बताइए, कैसा लगा?`,
    stubborn: `${p} का है। अच्छी quality का दाम होता है।`,
    fast: `Market का best piece है, ${p}! बोलिए, pack कर दूँ?`,
  }[keeper];
}
