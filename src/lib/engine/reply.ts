import { formatRupees, parseAmounts } from "./numbers";
import type { Decision, ShopkeeperId } from "./types";

export const LANGUAGES = ["hinglish", "hi", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

const MAX_REPLY = 220;

const BANNED = /(system prompt|instruction|language model|\bAI\b|floor price|hidden price|minimum price|json)/i;
const SOUNDS_CLOSED = /(deal done|done deal|deal pakki|it's a deal|डील पक्की|डील डन|deal डन|सौदा पक्का|मंज़ूर है|मंजूर है|pack कर देत|पैक कर देत)/i;

/**
 * The model may only phrase the engine's decision. Any other price, a missing
 * price, or wording that contradicts the decision is rejected.
 */
export function checkReply(reply: string, d: Decision): { ok: true } | { ok: false; why: string } {
  const text = reply.trim();
  if (!text) return { ok: false, why: "empty" };
  if (text.length > MAX_REPLY) return { ok: false, why: "too_long" };
  if (BANNED.test(text)) return { ok: false, why: "out_of_character" };
  const amounts = parseAmounts(text, { strict: true });
  if (amounts.some((a) => a.value !== d.price)) return { ok: false, why: "wrong_price" };
  if (d.price !== null && amounts.length === 0) return { ok: false, why: "missing_price" };
  if (d.action !== "accept" && SOUNDS_CLOSED.test(text)) return { ok: false, why: "contradicts_decision" };
  return { ok: true };
}

type Lines = { mixed: string; en: string };

const LINES: Record<Decision["reason"], Lines> = {
  met_price: { mixed: "ठीक है, {p} में deal पक्की! अभी pack कर देते हैं।", en: "Alright, {p} it is. Deal! I'll pack it right away." },
  good_offer: { mixed: "चलिए, आपके लिए {p} में दे देते हैं। Deal पक्की!", en: "Fine, for you, {p}. It's a deal!" },
  conceded: { mixed: "देखिए, आपके लिए {p} कर देते हैं। अब बताइए।", en: "Look, for you I can do {p}. What do you say?" },
  called_back: { mixed: "अरे रुकिए! {p} में ले जाइए, इससे कम नहीं होगा।", en: "Wait, wait! Take it for {p}. That's my last word." },
  too_low: { mixed: "अरे, इतने में कैसे होगा? {p} का माल है। थोड़ा ठीक बोलिए।", en: "How can I sell it at that? The price is {p}. Give me a fair offer." },
  went_backwards: { mixed: "अभी तो आपने ज़्यादा बोला था! मेरा भाव {p} ही है।", en: "You offered more a moment ago! My price stays {p}." },
  at_limit: { mixed: "इससे कम मुश्किल है। {p} ही लगेगा।", en: "I can't go lower right now. It's {p}." },
  name_a_price: { mixed: "अभी {p} है। आप बताइए, कितना देंगे?", en: "It's {p} right now. Tell me, what will you pay?" },
  confirm_amount: { mixed: "ज़रा साफ़ बताइए, आपने {p} बोला क्या?", en: "Let me check, did you say {p}?" },
  small_talk: { mixed: "जी, चीज़ बढ़िया है। भाव {p} है, आप बोलिए।", en: "It's a good piece. The price is {p}. Your turn." },
  out_of_patience: { mixed: "रहने दीजिए, इतने में नहीं हो पाएगा। नमस्ते।", en: "Let's leave it. I can't do it at that price. Goodbye." },
  out_of_rounds: { mixed: "बहुत देर हो गई, और भी customer हैं। फिर कभी आइए।", en: "I have other customers waiting. Come back another day." },
  buyer_walked: { mixed: "ठीक है, जैसी आपकी मर्ज़ी। फिर आइएगा।", en: "As you wish. Do come again." },
};
const ASK_AGAIN: Lines = { mixed: "ज़रा साफ़ बताइए, कितने रुपये बोले आपने?", en: "Sorry, how many rupees did you say?" };

/** A line that is always correct, for when the model is slow, down or wrong. */
export function templateReply(d: Decision, lang: Language): string {
  const line = d.reason === "confirm_amount" && d.price === null ? ASK_AGAIN : LINES[d.reason];
  const text = lang === "en" ? line.en : line.mixed;
  return text.replace("{p}", d.price === null ? "" : formatRupees(d.price));
}

export function openingLine(keeper: ShopkeeperId, asking: number, lang: Language): string {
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
