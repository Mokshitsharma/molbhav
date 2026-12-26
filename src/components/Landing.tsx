"use client";

import Link from "next/link";
import { useState } from "react";
import type { Filled, Quote } from "@/lib/client/api";
import { useHistory } from "@/lib/client/history";
import { isRegional } from "@/lib/engine/languages";
import { formatRupees } from "@/lib/engine/numbers";
import type { ShopkeeperId } from "@/lib/engine/types";
import { totalSaved } from "@/lib/engine/progress";
import { FEEDBACK_ON } from "./Feedback";
import { GoalBar } from "./GoalBar";
import { Keeper, KEEPER_NAMES } from "./Keeper";
import { LanguagePicker } from "./LanguagePicker";
import { PriceTags } from "./PriceTags";
import { QuickFill } from "./QuickFill";
import { useLang } from "./lang";
import { Lesson } from "./Lesson";
import { MarketCheck } from "./MarketCheck";
import { Wordmark } from "./ui";

export const SAMPLE: Quote = { item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, shopkeeperId: "friendly", lang: "hinglish" };
const MANNER: Record<ShopkeeperId, string> = { friendly: "Warm, patient", stubborn: "Proud, rarely lowers the price", fast: "Quick, bluffs a lot" };
const VIDEO = "https://youtu.be/sLsf9yYDIbo";
const ROW = "block rounded-2xl border border-ink/12 bg-white px-5 py-4 text-left leading-snug hover:border-ink/30";

export function Landing({ initial, starting, error, onStart, onCall, onDemo, onBill, onShop, onSupply, onSavings }: {
  initial: Quote; starting: boolean; error: string | null; onStart: (q: Quote) => void; onCall: (q: Quote) => void; onDemo: () => void; onBill: () => void; onShop: () => void; onSupply: () => void; onSavings: () => void;
}) {
  const [keeper, setKeeper] = useState<ShopkeeperId>(initial.shopkeeperId);
  const { lang, t: tr } = useLang();
  const [item, setItem] = useState(initial.item);
  const [asking, setAsking] = useState(String(initial.askingPrice));
  const [target, setTarget] = useState(String(initial.targetPrice));

  const { goal, real } = useHistory();

  const a = Number(asking), t = Number(target);
  const problem = !item.trim() ? "Enter the item." : !Number.isInteger(a) || a < 10 || a > 10_000_000 ? "Enter a quoted price from ₹10 to ₹1,00,00,000."
    : !target ? "Enter the price you want to pay."
    : !Number.isInteger(t) || t < 1 || t >= a ? "Your target must be below the quoted price." : null;

  // Only fill what was said or seen. An old target from another item would mislead.
  const fill = (f: Filled) => {
    if (f.item) setItem(f.item);
    if (f.quoted) setAsking(String(f.quoted));
    if (f.target || f.item || f.quoted) setTarget(f.target ? String(f.target) : "");
  };

  const chosen: Quote = { item: item.trim(), askingPrice: a, targetPrice: t, shopkeeperId: keeper, lang };
  return (
    <main className="dawn">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 pt-20 sm:px-8">
        <Wordmark />
        <div className="flex min-w-0 items-center gap-2">
          <a className="btn-2 hidden px-5 py-2 text-sm sm:block" href={VIDEO} target="_blank" rel="noopener">{tr("Watch the demo")}</a>
          <LanguagePicker small />
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl items-center gap-x-10 gap-y-4 px-5 pt-5 text-center sm:px-8 sm:pt-9 lg:grid-cols-2 lg:text-left">
        <div>
        <h1 className="hero font-display text-[2.4rem] leading-[1.06] font-normal text-balance sm:text-6xl">{tr("“Final price” is not always final")}</h1>
        <p className="mx-auto mt-3 max-w-xl text-lg leading-relaxed text-ink/80 text-balance lg:mx-0">{tr("Practise here, where a mistake costs nothing. Then use it in a real shop.")}</p>
        </div>
        <PriceTags onPlay={onDemo} />
      </div>

      {/* The shop counter: pick who stands behind it, see the price, start. */}
      <form className="mx-auto mt-5 max-w-4xl sm:mt-8 px-3 sm:px-8" onSubmit={(e) => { e.preventDefault(); if (!problem) onStart(chosen); }}>
        <div className="overflow-hidden rounded-3xl border-4 border-white/70 bg-white shadow-[0_30px_80px_-40px_#1e203380]">
          <fieldset>
            <legend className="sr-only">{tr("Choose a shopkeeper")}</legend>
            <div className="grid grid-cols-3 bg-[#eef0f6]">
              {(Object.keys(KEEPER_NAMES) as ShopkeeperId[]).map((id) => (
                <label key={id} className={`cursor-pointer px-2 py-3 text-center has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-indigo ${keeper === id ? "bg-white" : "text-ink/75 hover:bg-white/50"}`}>
                  <input type="radio" name="keeper" className="sr-only" checked={keeper === id} onChange={() => setKeeper(id)} />
                  <span className={`block font-semibold ${keeper === id ? "text-indigo" : ""}`}>{KEEPER_NAMES[id]}</span>
                  <span className="block text-xs leading-tight text-ink/75">{tr(MANNER[id])}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="stage relative flex items-end justify-center pt-4 sm:pt-10">
              <span className="h-28 sm:h-64"><Keeper id={keeper} mood="idle" /></span>
              <p className="absolute top-4 right-4 rounded-2xl rounded-bl-sm bg-white px-4 py-1.5 font-display text-2xl shadow-soft sm:top-7 sm:right-6 sm:text-3xl">{Number.isFinite(a) && a > 0 ? formatRupees(a) : "…"}</p>
            </div>
            <div className="flex min-w-0 flex-col justify-center gap-4 p-5 sm:p-8">
              <div>
                <p className="text-ink/75">{item === SAMPLE.item && a === SAMPLE.askingPrice ? tr("Sample quote") : tr("Your quote")}</p>
                <p className="font-display text-3xl leading-tight sm:text-4xl">{item || "…"}</p>
                <p className="mt-1 text-lg text-ink/75"><b className="text-ink">{Number.isFinite(a) ? formatRupees(a) : "–"}</b>, {tr("target")} <b className="text-ink">{target ? formatRupees(t) : "–"}</b></p>
              </div>
              <MarketCheck item={item} quoted={a} target={t} onPick={(p) => setTarget(String(p))} />
              <button disabled={starting || Boolean(problem)} className="btn py-3.5 text-lg">{starting ? tr("Opening the shop…") : tr("Bargain now")}</button>
              {/* The voice agent speaks Hindi and English for now. */}
              {!isRegional(lang) && <button type="button" disabled={starting || Boolean(problem)} onClick={() => onCall(chosen)} className="btn-2 -mt-1.5 py-3">{tr("Practise on a call (beta)")}</button>}
              {(error || problem) && <p role="alert" className="text-clay">{tr(error ?? problem!)}</p>}
            </div>
          </div>
          <details className="border-t border-ink/10 px-5 py-3.5 sm:px-8" open={initial.item !== SAMPLE.item || initial.askingPrice !== SAMPLE.askingPrice || initial.targetPrice !== SAMPLE.targetPrice}>
            <summary className="cursor-pointer font-semibold">{tr("Use my own item and price")}</summary>
            <div className="mt-3"><QuickFill lang={lang} onFill={fill} /></div>
            <div className="mt-3 grid grid-cols-2 gap-3 pb-2 text-sm font-semibold sm:grid-cols-3">
              <label className="col-span-2 sm:col-span-1">{tr("Item")}<input className="field" value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
              <label>{tr("Quoted price (₹)")}<input className="field" inputMode="numeric" value={asking} onChange={(e) => setAsking(e.target.value.replace(/\D/g, ""))} /></label>
              <label>{tr("Your target (₹)")}<input className="field" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} /></label>
            </div>
          </details>
        </div>
      </form>
      <button type="button" onClick={onDemo} className="mx-auto mt-5 block px-5 font-semibold underline underline-offset-4">{tr("Can't talk right now? Play the recorded demo")}</button>

      <section className="mx-auto mt-16 grid max-w-6xl gap-4 px-5 sm:mt-24 sm:px-8 md:grid-cols-2">
        <button type="button" onClick={onShop} className="counter flex min-h-52 flex-col justify-end rounded-3xl p-7 text-left md:row-span-2 md:p-10">
          {/* What the phone does: your line, then the same line in the shopkeeper's language. */}
          <span aria-hidden className="mb-8 flex flex-col gap-2 text-lg md:mb-14 md:text-2xl">
            <span className="w-fit rounded-2xl rounded-bl-sm bg-white/12 px-4 py-2" lang="hi">₹3,350 में दे दीजिए?</span>
            <span className="ml-auto w-fit rounded-2xl rounded-br-sm bg-saffron px-4 py-2 text-ink" lang="ta">₹3,350க்கு தர முடியுமா?</span>
          </span>
          <b className="font-display text-3xl font-normal sm:text-5xl">{tr("At the shop now")}</b>
          <span className="mt-2 text-lg text-white/85">{tr("Get the next line to say, live")}</span>
          <span className="mt-1 text-white/85">{tr("10 Indian languages, plus Hinglish and English")}</span>
        </button>
        <Link href="/sell" className="stage flex items-end gap-2 overflow-hidden rounded-3xl pr-4 shadow-soft sm:pr-6">
          <span className="h-24 shrink-0 pl-1 min-[360px]:h-28 sm:h-40"><Keeper id="buyer" mood="idle" /></span>
          <span className="min-w-0 flex-1 self-center py-5 wrap-anywhere"><b className="font-display text-xl leading-tight font-normal sm:text-3xl">{tr("You be the shopkeeper")}</b><span className="mt-1 block leading-snug text-ink/80">{tr("Say “final price” in your own voice. Can you fool the AI buyer?")}</span></span>
        </Link>
        <button type="button" onClick={onBill} className="rounded-3xl bg-white p-7 text-left shadow-soft">
          <b className="font-display text-2xl font-normal sm:text-3xl">{tr("Check a bill")}</b>
          <span className="mt-1 block text-ink/80">{tr("Find add-on fees and adding mistakes")}</span>
        </button>
        <button type="button" onClick={onSupply} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-3xl bg-[#ffe3c9] p-7 text-left shadow-soft md:col-span-2 md:px-10">
          <span className="min-w-0 flex-1 basis-64"><b className="font-display text-2xl font-normal sm:text-4xl">{tr("Own a shop? Bargain with the company")}</b><span className="mt-1 block text-ink/80 sm:text-lg">{tr("Practise getting a better rate for your stock")}</span></span>
          <span className="rounded-2xl bg-white px-5 py-3 text-center"><span className="block text-sm font-semibold">{tr("₹1 less on 500 pieces")}</span><span className="block font-display text-4xl">₹500</span></span>
        </button>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-5 sm:mt-24 sm:px-8">
        <ol className="grid gap-x-10 gap-y-5 md:grid-cols-3">
          {[tr("Bargain by voice with a shopkeeper who bluffs"), tr("See which “finals” were bluffs, and what to say next time"), tr("Take the right words into a real shop")].map((s, i) => (
            <li key={i} className="flex gap-4 border-t border-ink/15 pt-4 text-lg leading-snug md:block"><span className="font-display text-2xl text-indigo md:mb-2 md:block">{i + 1}</span>{s}</li>
          ))}
        </ol>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-5 sm:mt-24 sm:px-8">
        <h2 className="font-display text-3xl font-normal sm:text-4xl">{tr("More ways to practise and save")}</h2>
        <div className="mt-6 grid items-start gap-3 md:grid-cols-2">
          <button type="button" onClick={onSavings} className={ROW}>
            <b>{goal ? tr("My {year} savings goal", { year: goal.year }) : tr("Set a New Year savings goal")}</b>
            {goal ? <GoalBar /> : <span className="block text-ink/75">{real.length ? tr("You reported saving {amount} so far", { amount: formatRupees(totalSaved(real)) }) : tr("Track what you really save, and see which tricks you fall for")}</span>}
          </button>
          <Link href="/tricks" className={ROW}><b>{tr("8 shopkeeper tricks")}</b><span className="block text-ink/75">{tr("What they say, and a polite reply with your price")}</span></Link>
          <Lesson />
          <Link href="/lab" className={ROW}><b>{tr("Which way of bargaining works? See the Strategy Lab")}</b></Link>
          {FEEDBACK_ON && <Link href="/feedback" className={ROW}><b>{tr("Tell us what you think")}</b></Link>}
        </div>
      </section>

      <footer className="mt-16 border-t border-ink/10 bg-[#f4f5fa] sm:mt-24">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1fr_auto]">
          <div className="max-w-2xl space-y-3">
            <p className="text-lg">{tr("Every price comes from our own code. The AI only says it.")}<span className="block">{tr("Free, with no login")}</span></p>
            <p className="flex flex-wrap gap-x-5 gap-y-1 font-semibold underline underline-offset-4">
              <a href={VIDEO} target="_blank" rel="noopener">{tr("Watch the demo")}</a>
              <a href="https://github.com/Mokshitsharma/molbhav" target="_blank" rel="noopener">{tr("See the code")}</a>
            </p>
            <p className="text-sm text-ink/75">
              {tr("Your voice and photos are sent to Sarvam AI for processing. This app does not store them. The shopkeepers are simulated and speak with AI-generated voices. Their limits are not market prices.")}
            </p>
          </div>
          <div className="hidden items-center gap-4 md:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/qr.svg" alt="" className="size-28 shrink-0 rounded-xl bg-white p-1.5" />
            <p className="max-w-44"><b className="block">{tr("Open it on your phone")}</b>{tr("Point your phone's camera at this code.")}</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
