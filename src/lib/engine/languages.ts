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

export type LanguageCode = `${Exclude<Language, "hinglish">}-IN`;
export const languageCode = (l: Language): LanguageCode => (l === "hinglish" ? "hi-IN" : `${l}-IN`);
