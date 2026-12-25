export const LANGUAGES = ["hinglish", "hi", "en", "bn", "gu", "kn", "ml", "mr", "od", "pa", "ta", "te"] as const;
export type Language = (typeof LANGUAGES)[number];
/** Languages whose rules are not written by hand: Saaras also gives us English to read numbers from. */
export type Regional = Exclude<Language, "hinglish" | "hi" | "en">;

/** Each name as its speakers write it. */
export const LANGUAGE_NAMES: Record<Language, { label: string; name: string }> = {
  hinglish: { label: "Hinglish", name: "Hinglish" },
  hi: { label: "हिन्दी", name: "Hindi" },
  en: { label: "English", name: "English" },
  bn: { label: "বাংলা", name: "Bengali" },
  gu: { label: "ગુજરાતી", name: "Gujarati" },
  kn: { label: "ಕನ್ನಡ", name: "Kannada" },
  ml: { label: "മലയാളം", name: "Malayalam" },
  mr: { label: "मराठी", name: "Marathi" },
  od: { label: "ଓଡ଼ିଆ", name: "Odia" },
  pa: { label: "ਪੰਜਾਬੀ", name: "Punjabi" },
  ta: { label: "தமிழ்", name: "Tamil" },
  te: { label: "తెలుగు", name: "Telugu" },
};

export const REGIONAL = LANGUAGES.filter((l): l is Regional => !["hinglish", "hi", "en"].includes(l));
export const isRegional = (l: Language): l is Regional => (REGIONAL as Language[]).includes(l);
/** Hand-written lines exist in Hinglish and English. Everyone but Hindi speakers starts from English. */
export const usesHindi = (l: Language) => l === "hinglish" || l === "hi";

const DEVANAGARI = /[\u0900-\u0963\u0966-\u097f]/;
const SCRIPT: Record<Regional, RegExp> = {
  bn: /[\u0980-\u09ff]/, gu: /[\u0a80-\u0aff]/, kn: /[\u0c80-\u0cff]/, ml: /[\u0d00-\u0d7f]/, mr: DEVANAGARI,
  od: /[\u0b00-\u0b7f]/, pa: /[\u0a00-\u0a7f]/, ta: /[\u0b80-\u0bff]/, te: /[\u0c00-\u0c7f]/,
};
/** Two people who need a translator. Hindi and Hinglish speakers do not. */
export const needTranslator = (mine: Language, theirs: Language | undefined): theirs is Language =>
  theirs !== undefined && theirs !== mine && !(usesHindi(mine) && usesHindi(theirs));

/** Models sometimes slip into Hindi. Hindi and Marathi share a script, so that slip is not caught here. */
export function inScript(text: string, lang: Language): boolean {
  if (lang === "en") return !DEVANAGARI.test(text);
  if (!isRegional(lang)) return true;
  return SCRIPT[lang].test(text) && (lang === "mr" || !DEVANAGARI.test(text));
}

/** Puts values into the {gaps} of a sentence, in any language. */
export type Values = Record<string, string | number>;
export const fill = (s: string, values?: Values) => (values ? s.replace(/\{(\w+)\}/g, (all, k: string) => (k in values ? String(values[k]) : all)) : s);

export type LanguageCode = `${Exclude<Language, "hinglish">}-IN`;
export const languageCode = (l: Language): LanguageCode => (l === "hinglish" ? "hi-IN" : `${l}-IN`);
