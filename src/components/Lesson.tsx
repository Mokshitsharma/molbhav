"use client";

import { useState } from "react";
import { languageCode, usesHindi, type Language } from "@/lib/engine/languages";
import { useLang } from "./lang";

/** Languages the lesson has been dubbed into, with Sarvam's Dubbing API. */
const DUBBED: Language[] = ["hi", "ta"];

/** A 26-second lesson. The pictures use no words, so only the voice and captions change. */
export function Lesson() {
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const voice = usesHindi(lang) ? "hi" : lang;
  if (!DUBBED.includes(voice)) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-3 rounded-xl border-2 border-teal bg-white px-4 py-3 text-left">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-chilli text-white"><svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden><path d="M7 4l13 8-13 8z" /></svg></span>
        <span><b className="font-display text-lg text-teal">{t("Three steps to bargain")}</b><span className="block text-sm leading-snug">{t("A 26-second video")}</span></span>
      </button>
    );
  }
  return (
    <figure>
      <video key={voice} controls autoPlay playsInline className="aspect-4/3 w-full rounded-xl bg-cloth" src={`/lesson/${voice}.mp4`}>
        {/* Shown below the picture, which is small on a phone. */}
        <track
          default kind="captions" srcLang={languageCode(voice)} src={`/lesson/${voice}.vtt`}
          ref={(el) => {
            if (!el) return;
            el.track.mode = "hidden";
            el.track.oncuechange = () => { const cue = el.track.activeCues?.[0]; if (cue) setCaption((cue as VTTCue).text); };
          }}
        />
      </video>
      <p lang={languageCode(voice)} className="mt-2 min-h-14 leading-snug font-semibold">{caption}</p>
      <figcaption className="mt-1 text-xs text-ink/75">{t("Example prices. AI voice.")}</figcaption>
    </figure>
  );
}
