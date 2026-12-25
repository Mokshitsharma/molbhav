/** Words that promise more is coming: "और", "लेकिन", "but". */
const JOINING = /(^|\s)(और|तो|लेकिन|मगर|पर|कि|अगर|क्योंकि|या|aur|to|toh|lekin|magar|par|ki|agar|kyunki|ya|and|but|or|if|because|so)$/i;
/** A number at the very end may be half an amount: "तीन हज़ार… पाँच सौ". */
const OPEN_NUMBER = /(\d|सौ|हज़ार|हजार|लाख|sau|hazaar|hazar|hajar|lakh|hundred|thousand|হাজার|লাখ|હજાર|લાખ|ಸಾವಿರ|ಲಕ್ಷ|യിരം|ലക്ഷം|ହଜାର|ଲକ୍ଷ|ਹਜ਼ਾਰ|ਹਜ਼ਾਰ|ਲੱਖ|யிரம்|லட்சம்|వేలు|వేల|లక్ష|साढ़े|sadhe|saadhe)$/i;

/** Did the buyer finish the thought, so the shopkeeper may answer after a short pause? */
export function soundsFinished(t: { heard: boolean; transcript: string; action: string; debug: { intent: string } }): boolean {
  if (!t.heard || t.action === "clarify" || t.debug.intent === "off_topic") return false;
  const text = t.transcript.normalize("NFC").replace(/[\s.,!?।…"']+$/u, "");
  return text !== "" && !/(…|\.\.\.|,)\s*$/.test(t.transcript) && !JOINING.test(text) && !OPEN_NUMBER.test(text);
}
