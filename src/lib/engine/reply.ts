import { hindiProblem } from "./hindi";
import { pointsIn } from "./interpret";
import { isRegional, usesHindi, type Language } from "./languages";
import native from "./native-lines.json";
import { formatRupees, parseAmounts } from "./numbers";
import { SHOPKEEPERS } from "./shopkeepers";
import { DIDI } from "./didi-lines";
import { ASK_AGAIN, FINAL_LINES, LINES, POINT_LINES, type Lines } from "./reply-lines";
import type { Decision, ShopkeeperId, Tactic } from "./types";

export { LANGUAGES, type Language } from "./languages";
export { ASK_AGAIN, FINAL_LINES, LINES };

const MAX_REPLY = 220;

const BANNED = /(system prompt|instruction|language model|\bAI\b|floor price|hidden price|minimum price|json)/i;
const SOUNDS_CLOSED = /(deal done|done deal|deal pakki|it's a deal|डील पक्की|डील डन|deal डन|सौदा पक्का|मंज़ूर है|मंजूर है|pack कर देत|पैक कर देत)/i;

export const SAYS_FINAL = /(final|last price|last word|फाइनल|फ़ाइनल|आखिरी|आख़िरी|लास्ट प्राइस|इससे कम (नहीं|में नहीं|मुश्किल|नही)|फायनल|शेवट|अंतिम|અંતિમ|ফাইনাল|শেষ|ફાઇનલ|છેલ્લ|ಫೈನಲ್|ಕೊನೆ|ഫൈനൽ|അവസാന|ଫାଇନାଲ|ଶେଷ|ਫਾਈਨਲ|ਆਖ਼ਰੀ|ਆਖ਼ਰੀ|ਆਖਰੀ|ஃபைனல்|பைனல்|கடைசி|ఫైనల్|చివరి)/i;
/** Hundred, thousand or lakh in words. The parser cannot read these, so the price must be in digits. */
export const NATIVE_SCALE = /(হাজার|লাখ|লক্ষ|শো(?=[\s।,.!?]|$)|હજાર|લાખ|સો(?=[\s,.!?]|$)|ಸಾವಿರ|ನೂರ|ಲಕ್ಷ|യിരം|യിരത്ത|നൂറ|ന്നൂറ|ഞ്ഞൂറ|ലക്ഷ|ହଜାର|ଶହ|ଲକ୍ଷ|ਹਜ਼ਾਰ|ਹਜ਼ਾਰ|ਹਜਾਰ|ਸੌ(?=[\s।,.!?]|$)|ਲੱਖ|யிரம்|யிரத்|நூறு|நூற்|லட்ச|వేల|వెయ్యి|వంద|ొందల|లక్ష)/;
/** "₹4,300 दूँगा" says the shopkeeper pays. He sells: "₹4,300 में दूँगा". */
const PAYS_BUYER = /₹\s?[\d,]+(?:\.\d+)?\s*(रुपये|रुपए|rupees)?\s*(ही|तो)?\s*(दूँग|दूंग|दूँग|देंग|दे (दूँग|दूंग|देंग|देत|सकत)|देत[ाीे])/;
const MALE = /([ूऊ][ंँ]गा|(सकता|रहा|देता|करता|जाता) (हूँ|हूं))/;
const FEMALE = /([ूऊ][ंँ]गी|(सकती|रही|देती|करती|जाती) (हूँ|हूं))/;

/** "तुम अपने परिवार जैसे हो" says you are like your own family. She means "तुम तो घर जैसे हो". */
const ODD_HINDI = /(तुम|आप|तू)( तो| भी)? अपने (परिवार|घर)( के| वालों)? (जैस|की तरह)/;

/**
 * Says the price is not moving. Wrong in a line that lowers it. "I cannot go lower than this" is fine:
 * it is about the new price, so "और कम नहीं", "further" and a price in the same phrase do not count.
 */
const SAYS_SAME = new RegExp([
  "(price|rate|offer)s?\\b[^.!?₹]{0,25}(does not|doesn[’']t|do not|don[’']t|will not|won[’']t|cannot|can[’']t|never|not) (going to )?(change|chang|move|mov|budge|budg|come down|go down)",
  "(do not|don[’']t|will not|won[’']t|cannot|can[’']t|never|am not|not) (going to )?((change|changing) (my |the |this |any )?(price|rate)|(reduce|reducing|lower|lowering|drop|dropping|cut|cutting)\\b)(?![^.!?]{0,20}(further|more|below|lower than|less than))",
  "same (price|rate)|(price|rate) (is|stays|remains) (the same|fixed)|hold(ing)? my (price|rate)",
  "(price|rate|दाम|कीमत|क़ीमत|भाव|रेट|प्राइस)( तो| में)? ?(नहीं बदल|कम नहीं|वही (है|रहेग)|fixed|फिक्स)",
].join("|"), "i");

/** The first word, which is what the ear notices. Any price counts as the same word. */
export function openingWord(text: string): string {
  return text.toLowerCase().replace(/₹\s?[\d,]+(?:\.\d+)?/g, "₹").replace(/[^\p{L}\p{M}\p{N}₹\s]/gu, " ").trim().split(/\s+/)[0] ?? "";
}

/** The language of the reply, and what the buyer said now and before. */
export interface Said { lang: Language; now?: string; before?: readonly string[] }

/** Goes back to a reason from an earlier line that the buyer did not repeat just now. */
function oldPoint(text: string, said: Said): boolean {
  if (said.now === undefined || !said.before?.length) return false;
  const now = pointsIn(said.now), before = said.before.flatMap(pointsIn);
  // "दूसरे customer" are the people waiting, not another shop.
  return pointsIn(text.replace(/(दूसर|doosr|dusr|other)\S*\s+(customer|ग्राहक)/gi, "")).some((p) => before.includes(p) && !now.includes(p));
}

/**
 * The model may only phrase the engine's decision. Any other price, a missing
 * price, or wording that contradicts the decision is rejected. So is starting like
 * one of her last lines.
 */
export function checkReply(reply: string, d: Decision, keeper?: ShopkeeperId, lastLines: readonly string[] = [], said?: Said): { ok: true } | { ok: false; why: string } {
  const text = reply.trim();
  if (!text) return { ok: false, why: "empty" };
  if (text.length > MAX_REPLY) return { ok: false, why: "too_long" };
  if (BANNED.test(text)) return { ok: false, why: "out_of_character" };
  const amounts = parseAmounts(text, { strict: true });
  if (amounts.some((a) => a.value !== d.price)) return { ok: false, why: "wrong_price" };
  if (NATIVE_SCALE.test(text)) return { ok: false, why: "price_in_words" };
  if (d.price !== null && amounts.length === 0) return { ok: false, why: "missing_price" };
  if (d.action !== "accept" && SOUNDS_CLOSED.test(text)) return { ok: false, why: "contradicts_decision" };
  if ((d.reason === "conceded" || d.reason === "called_back") && SAYS_SAME.test(text)) return { ok: false, why: "denies_the_drop" };
  // The engine decides when to say "final"; the bluff record depends on it.
  if (d.price !== null && d.action !== "clarify" && d.action !== "accept" && SAYS_FINAL.test(text) !== d.isFinal) {
    return { ok: false, why: d.isFinal ? "missing_final" : "unplanned_final" };
  }
  if (PAYS_BUYER.test(text)) return { ok: false, why: "pays_the_buyer" };
  if (keeper && (SHOPKEEPERS[keeper].gender === "f" ? MALE : FEMALE).test(text)) return { ok: false, why: "wrong_gender" };
  if (/some amount/i.test(text)) return { ok: false, why: "placeholder" };
  if (ODD_HINDI.test(text)) return { ok: false, why: "odd_hindi" };
  if (said && keeper && usesHindi(said.lang)) {
    const why = hindiProblem(text, keeper);
    if (why) return { ok: false, why };
  }
  if (said && oldPoint(text, said)) return { ok: false, why: "old_point" };
  if (lastLines.some((l) => openingWord(l) === openingWord(text))) return { ok: false, why: "repeated_opening" };
  return { ok: true };
}

const fill = (line: string, price: number | null) => line.replace("{p}", price === null ? "" : formatRupees(price));

/** What a template can use to sound less like a template. Without it, the first line of each list is used. */
export interface Moment { lastLines: readonly string[]; /** Any number that changes each turn. */ turn: number; tactic: Tactic }
const REACTS = new Set<Decision["reason"]>(["conceded", "too_low", "at_limit", "name_a_price"]);

/** A line that is always correct, for when the model is slow, down or wrong. */
export function templateReply(d: Decision, lang: Language, keeper: ShopkeeperId = "stubborn", now?: Moment): string {
  if (isRegional(lang)) {
    const lines = native[lang][SHOPKEEPERS[keeper].gender];
    const say = lines[d.reason === "confirm_amount" && d.price === null ? "ask_again" : d.reason];
    return fill(say, d.price) + (d.isFinal && d.price !== null ? ` ${lines[d.tell ?? "calm"]}` : "");
  }
  const turn = now?.turn ?? 0;
  // Sunita didi speaks with तुम and बेटा, so she has her own Hindi lines.
  const own = keeper === "friendly" && usesHindi(lang) ? DIDI : null;
  const from = (l: Lines) => { const all = l[lang]; return all.map((_, i) => all[(i + turn) % all.length]!); };
  const says = from(d.reason === "confirm_amount" && d.price === null ? own?.askAgain ?? ASK_AGAIN : (own?.lines ?? LINES)[d.reason]);
  const point = now && now.tactic !== "none" && REACTS.has(d.reason) ? from((own?.points ?? POINT_LINES)[now.tactic]) : null;
  const used = new Set((now?.lastLines ?? []).map(openingWord));
  const fresh = (l: string) => !used.has(openingWord(l));
  const text = point ? `${point.find(fresh) ?? point[0]!} ${says[0]!}` : says.find(fresh) ?? says[0]!;
  return fill(text, d.price) + (d.isFinal && d.price !== null ? ` ${from((own?.finals ?? FINAL_LINES)[d.tell ?? "calm"])[0]!}` : "");
}

export function openingLine(keeper: ShopkeeperId, asking: number, lang: Language, quantity?: number): string {
  if (quantity && !isRegional(lang)) {
    const rate = formatRupees(asking), n = quantity.toLocaleString("en-IN");
    if (lang === "en") return { friendly: `Good to see you again! For ${n} pieces, the rate is ${rate} each. How does that sound?`, stubborn: `Company rate is ${rate} a piece, for ${n} pieces. The brand sells itself.`, fast: `${n} pieces at ${rate} each, ready to ship today! Shall I write the order?` }[keeper];
    return {
      friendly: `आओ बेटा, आओ! ${n} piece का rate ${rate} per piece है। बताओ, कैसा लगा?`,
      stubborn: `${n} piece के लिए company rate ${rate} per piece है। Brand का नाम ही काफ़ी है।`,
      fast: `${n} piece, ${rate} per piece, माल आज ही निकल जाएगा! बोलिए, order लिख लूँ?`,
    }[keeper];
  }
  if (isRegional(lang)) return fill(native[lang][SHOPKEEPERS[keeper].gender][`open_${keeper}`], asking);
  const p = formatRupees(asking);
  if (lang === "en") {
    return { friendly: `Come, come! This one is ${p}. Tell me, what do you think?`, stubborn: `${p}. Good quality costs money.`, fast: `Best piece in the market, ${p}! Shall I pack it?` }[keeper];
  }
  return {
    friendly: `आओ बेटा, आओ! यह ${p} का है। बताओ, कैसा लगा?`,
    stubborn: `${p} का है। अच्छी quality का दाम होता है।`,
    fast: `Market का best piece है, ${p}! बोलिए, pack कर दूँ?`,
  }[keeper];
}
