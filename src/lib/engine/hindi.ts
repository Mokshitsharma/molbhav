import type { ShopkeeperId } from "./types";

/**
 * How each shopkeeper addresses the buyer in Hindi and Hinglish. Sunita didi says तुम and बेटा.
 * Gupta ji and Raju bhai say आप. One line never mixes the two.
 */
const words = (text: string): string[] => text.normalize("NFD").replace(/\u093c/g, "").normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];

const AAP = /^(आप(को|का|के|की|से|ने|में|पर|लोग)?|aap(ko|ka|ke|ki|se|ne)?|.*(इए|इये|िए|िये)(गा)?|बताएं|बताएँ|समझें|सुनें)$/;
/** Same ending, other meaning: "for", "gave", "did", "needed", "so". */
const NOT_AAP = new Set(["लिए", "लिये", "इसलिए", "इसलिये", "दिए", "दिये", "किए", "किये", "चाहिए", "चाहिये", "पहिए"]);
const TUM = /^(तुम(को|से|ने|में|पर|लोग)?|तुम्ह.*|तू|तुझ.*|तेर[ाेी]|tum(ko|se|ne)?|tumh.*|.*(ोगे|ओगे)|बोलो|देखो|सुनो|बताओ|चलो|जाओ|आओ|लो|करो|रुको|छोडो|समझो|सोचो|रखो|लगाओ|दिखाओ|मानो|कहो|पूछो|बैठो|ठहरो)$/;
/** "दो" is also "two", so only "दे दो", "बता दो" and the like count. */
const DO = /(दे|बता|कर|बोल|लगा|रहने|छोड) दो(?![\p{L}\p{M}])/u;
/** आप can also hide in a question: "कितना देंगे?" */
const HIDDEN_AAP = /कितन[ाेी][^।.!?]{0,20}(देंगे|लेंगे|करेंगे|चाहेंगे|रहे हैं)/;

/** Other names for the buyer do not go with बेटा. */
const OTHER_NAMES = /^(भैया|भाई|भाईसाहब|सर|मैडम|साहब|दीदी|sir|madam|bhaiya|bhai)$/;

export function hindiProblem(text: string, keeper: ShopkeeperId): string | null {
  const all = words(text);
  const line = all.join(" ");
  if (all.includes("बीटा")) return "misspelt_beta";
  const aap = all.some((w) => AAP.test(w) && !NOT_AAP.has(w)) || HIDDEN_AAP.test(line);
  const tum = all.some((w) => TUM.test(w)) || DO.test(line);
  if (keeper === "friendly") return aap ? (tum ? "mixed_address" : "says_aap") : all.some((w) => OTHER_NAMES.test(w)) ? "mixed_address" : all.includes("बेटा") ? null : "no_beta";
  return tum ? (aap ? "mixed_address" : "says_tum") : all.includes("बेटा") || all.includes("beta") ? "says_beta" : null;
}
