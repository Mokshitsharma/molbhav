"use client";

import { useLang } from "./lang";

const side = "fixed inset-y-0 hidden w-[calc((100vw-28rem)/2)] flex-col justify-center gap-5 px-[clamp(1.25rem,3vw,3.5rem)] text-cloth min-[1100px]:flex";

/** On a laptop the shop is a narrow column. These tell a first-time visitor what it is for. */
export function Sides() {
  const { t } = useLang();
  return (
    <>
      <aside className={`${side} left-0`}>
        <h2 className="font-display text-3xl leading-tight font-extrabold text-balance">{t("“Final price” is not always final")}</h2>
        <p className="text-lg">{t("Practise here, where a mistake costs nothing. Then use it in a real shop.")}</p>
        <ol className="space-y-3">
          {[t("Bargain by voice with a shopkeeper who bluffs"), t("See which “finals” were bluffs, and what to say next time"), t("Take the right words into a real shop")].map((s, i) => (
            <li key={i} className="flex items-start gap-3"><b className="grid size-8 shrink-0 place-items-center rounded-full bg-marigold font-display text-ink">{i + 1}</b><span className="pt-1">{s}</span></li>
          ))}
        </ol>
      </aside>
      <aside className={`${side} right-0`}>
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/qr.svg" alt="" className="size-28 shrink-0 rounded-lg bg-white p-1" />
          <p><b className="block font-display text-xl">{t("Open it on your phone")}</b>{t("Point your phone's camera at this code.")}</p>
        </div>
        <ul className="space-y-2">
          <li>{t("10 Indian languages, plus Hinglish and English")}</li>
          <li>{t("Every price comes from our own code. The AI only says it.")}</li>
          <li>{t("Free, with no login")}</li>
        </ul>
        <p className="flex flex-wrap gap-x-5 gap-y-1 font-semibold">
          <a className="underline focus-visible:outline-marigold" href="https://youtu.be/tokeYQYr9mY" target="_blank" rel="noopener">{t("Watch the demo")}</a>
          <a className="underline focus-visible:outline-marigold" href="https://github.com/Mokshitsharma/molbhav" target="_blank" rel="noopener">{t("See the code")}</a>
        </p>
      </aside>
    </>
  );
}
