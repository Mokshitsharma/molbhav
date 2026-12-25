"use client";

import { useLang } from "./lang";
import { LANGUAGE_NAMES, LANGUAGES } from "@/lib/engine/languages";

export function LanguagePicker() {
  const { lang: value, setLang: onChange, t } = useLang();
  return (
    <fieldset>
      <legend className="mx-auto mb-2 text-sm font-semibold">{t("Bargain in your language")}</legend>
      <div className="flex flex-wrap justify-center gap-1.5">
        {LANGUAGES.map((id) => (
          <label key={id} title={LANGUAGE_NAMES[id].name} className={`cursor-pointer rounded-full border-2 px-3 py-1 text-sm font-semibold has-focus-visible:outline-3 has-focus-visible:outline-teal ${value === id ? "border-teal bg-teal text-white" : "border-ink/25 bg-white"}`}>
            <input type="radio" name="lang" className="sr-only" checked={value === id} onChange={() => onChange(id)} aria-label={LANGUAGE_NAMES[id].name} />{LANGUAGE_NAMES[id].label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
