"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { fill, languageCode, LANGUAGES, type Language, type Values } from "@/lib/engine/languages";

/** The English text is the key. A missing translation shows English, never a blank. */
export type T = (english: string, values?: Values) => string;
type Words = Record<string, string>;

const Ctx = createContext<{ lang: Language; t: T; setLang: (l: Language) => void }>({ lang: "hinglish", t: fill, setLang: () => {} });
export const useLang = () => useContext(Ctx);

const KEY = "molbhav.lang";
const never = () => () => {};
const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** Hinglish speakers get English menus, as on most Indian apps. */
const hasWords = (l: Language) => l !== "hinglish" && l !== "en";

export function LangProvider({ children }: { children: React.ReactNode }) {
  const saved = useSyncExternalStore(never, stored, () => null);
  const [chosen, setChosen] = useState<Language | null>(null);
  const lang = chosen ?? LANGUAGES.find((l) => l === saved) ?? "hinglish";
  const [loaded, setLoaded] = useState<{ lang: Language; words: Words } | null>(null);

  useEffect(() => {
    document.documentElement.lang = hasWords(lang) ? languageCode(lang) : "en-IN";
    if (!hasWords(lang)) return;
    let live = true;
    // Only the chosen language is downloaded.
    import(`@/ui/${lang}.json`).then((m: { default: Words }) => { if (live) setLoaded({ lang, words: m.default }); }).catch(() => {});
    return () => { live = false; };
  }, [lang]);

  const setLang = useCallback((l: Language) => {
    setChosen(l);
    try { localStorage.setItem(KEY, l); } catch { /* Private browsing: kept for this visit only. */ }
  }, []);
  const value = useMemo(() => {
    const words = loaded?.lang === lang ? loaded.words : null;
    return { lang, setLang, t: words ? ((s, v) => fill(words[s] ?? s, v)) as T : fill };
  }, [lang, loaded, setLang]);
  return <Ctx value={value}>{children}</Ctx>;
}
