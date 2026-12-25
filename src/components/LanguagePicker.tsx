"use client";

import { useLang } from "./lang";
import { LANGUAGE_NAMES, LANGUAGES, type Language } from "@/lib/engine/languages";

export function LanguagePicker({ small = false }: { small?: boolean }) {
  const { lang, setLang, t } = useLang();
  return (
    <label className="min-w-0 text-sm font-semibold">
      <span className={small ? "sr-only" : ""}>{t("Bargain in your language")}</span>
      <select className={small ? "btn-2 h-10 w-32 cursor-pointer px-3.5 text-left" : "field"} value={lang} onChange={(e) => setLang(e.target.value as Language)}>
        {LANGUAGES.map((id) => <option key={id} value={id}>{small || LANGUAGE_NAMES[id].label === LANGUAGE_NAMES[id].name ? LANGUAGE_NAMES[id].label : `${LANGUAGE_NAMES[id].label} (${LANGUAGE_NAMES[id].name})`}</option>)}
      </select>
    </label>
  );
}
