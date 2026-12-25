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
import { QuickFill } from "./QuickFill";
import { useLang } from "./lang";
import { Lesson } from "./Lesson";
import { Frame } from "./ui";

export const SAMPLE: Quote = { item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, shopkeeperId: "friendly", lang: "hinglish" };
const MANNER: Record<ShopkeeperId, string> = { friendly: "Warm, patient", stubborn: "Proud, rarely lowers the price", fast: "Quick, bluffs a lot" };

export function Landing({ initial, starting, error, onStart, onCall, onDemo, onBill, onShop, onSavings }: {
  initial: Quote; starting: boolean; error: string | null; onStart: (q: Quote) => void; onCall: (q: Quote) => void; onDemo: () => void; onBill: () => void; onShop: () => void; onSavings: () => void;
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
  const savings = (
    <button type="button" onClick={onSavings} className="rounded-xl border-2 border-teal bg-white px-4 py-3 text-left">
      <b className="font-display text-lg text-teal">{goal ? tr("My {year} savings goal", { year: goal.year }) : tr("Set a New Year savings goal")}</b>
      {goal ? <GoalBar /> : <span className="block text-sm leading-snug">{real.length ? tr("You reported saving {amount} so far", { amount: formatRupees(totalSaved(real)) }) : tr("Track what you really save, and see which tricks you fall for")}</span>}
    </button>
  );
  return (
    <Frame scroll>
      <form className="flex flex-1 flex-col gap-5 px-5 pt-4 pb-8" onSubmit={(e) => { e.preventDefault(); if (!problem) onStart(chosen); }}>
        <div className="text-center">
          <h1 className="font-display text-[1.6rem] leading-tight min-[360px]:text-[2rem] font-extrabold text-balance">{tr("Practise the bargain before you pay")}</h1>
          <p className="mt-1.5 text-ink/80">{tr("Talk to a shopkeeper who bluffs. Learn when “final price” is not final.")}</p>
        </div>

        <fieldset>
          <legend className="sr-only">{tr("Choose a shopkeeper")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(KEEPER_NAMES) as ShopkeeperId[]).map((id) => (
              <label key={id} className={`cursor-pointer overflow-hidden rounded-xl border-[3px] bg-white text-center has-focus-visible:outline-3 has-focus-visible:outline-teal ${keeper === id ? "border-chilli" : "border-transparent"}`}>
                <input type="radio" name="keeper" className="sr-only" checked={keeper === id} onChange={() => setKeeper(id)} />
                <span className="flex h-20 items-end justify-center overflow-hidden pt-2"><Keeper id={id} mood="idle" /></span>
                <span className="block px-1 pt-1 font-display font-bold">{KEEPER_NAMES[id]}</span>
                <span className="block px-1 pb-2 text-xs leading-tight text-ink/75">{tr(MANNER[id])}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <LanguagePicker />

        <button disabled={starting || Boolean(problem)} className="btn py-4 text-xl">{starting ? tr("Opening the shop…") : tr("Bargain now")}</button>
        {/* The voice agent speaks Hindi and English for now. */}
        {!isRegional(lang) && <button type="button" disabled={starting || Boolean(problem)} onClick={() => onCall(chosen)} className="-mt-2 rounded-[10px] border-2 border-chilli bg-white py-3 font-display text-lg font-bold text-chilli disabled:opacity-50">{tr("Practise on a call (beta)")}</button>}
        {(error || problem) && <p role="alert" className="text-center text-chilli">{tr(error ?? problem!)}</p>}

        <details className="tag px-7 py-3" open={initial.item !== SAMPLE.item || initial.askingPrice !== SAMPLE.askingPrice || initial.targetPrice !== SAMPLE.targetPrice}>
          <summary className="cursor-pointer">
            <span className="text-sm font-semibold">{item === SAMPLE.item && a === SAMPLE.askingPrice ? tr("Sample quote") : tr("Your quote")}: {item || "…"}</span>
            <span className="block"><b className="font-display text-2xl">{Number.isFinite(a) ? formatRupees(a) : "–"}</b> · {tr("target")} {Number.isFinite(t) ? formatRupees(t) : "–"}</span>
            <span className="text-sm underline">{tr("Use my own item and price")}</span>
          </summary>
          <div className="mt-3"><QuickFill lang={lang} onFill={fill} /></div>
          <div className="mt-3 grid grid-cols-2 gap-3 pb-1 text-sm font-semibold">
            <label className="col-span-2">{tr("Item")}<input className="field" value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
            <label>{tr("Quoted price (₹)")}<input className="field" inputMode="numeric" value={asking} onChange={(e) => setAsking(e.target.value.replace(/\D/g, ""))} /></label>
            <label>{tr("Your target (₹)")}<input className="field" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} /></label>
          </div>
        </details>

        <Link href="/sell" className="flex items-center gap-3 overflow-hidden rounded-xl border-[3px] border-marigold bg-white pr-4">
          <span className="h-18 shrink-0 self-end pt-2 pl-1"><Keeper id="buyer" mood="idle" /></span>
          <span className="py-2"><b className="font-display text-lg">{tr("You be the shopkeeper")}</b><span className="block text-sm leading-snug">{tr("Say “final price” in your own voice. Can you fool the AI buyer?")}</span></span>
        </Link>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onBill} className="rounded-xl bg-teal px-4 py-3 text-left text-white"><b className="font-display text-lg">{tr("Check a bill")}</b><span className="block text-sm leading-snug opacity-90">{tr("Find add-on fees and adding mistakes")}</span></button>
          <button type="button" onClick={onShop} className="rounded-xl bg-teal px-4 py-3 text-left text-white"><b className="font-display text-lg">{tr("At the shop now")}</b><span className="block text-sm leading-snug opacity-90">{tr("Get the next line to say, live")}</span></button>
        </div>

        {goal && savings}
        <details>
          <summary className="cursor-pointer py-1 text-center font-display text-lg font-bold">{tr("More ways to practise and save")}</summary>
          <div className="mt-3 flex flex-col gap-4">
            {!goal && savings}
            <Lesson />
            <Link href="/tricks" className="rounded-xl border-2 border-teal bg-white px-4 py-3">
              <b className="font-display text-lg text-teal">{tr("8 shopkeeper tricks")}</b>
              <span className="block text-sm leading-snug">{tr("What they say, and a polite reply with your price")}</span>
            </Link>
            <Link href="/lab" className="text-center text-sm font-semibold underline">{tr("Which way of bargaining works? See the Strategy Lab")}</Link>
            {FEEDBACK_ON && <Link href="/feedback" className="text-center text-sm font-semibold underline">{tr("Tell us what you think")}</Link>}
          </div>
        </details>
        <button type="button" onClick={onDemo} className="text-center text-sm font-semibold underline">{tr("Can't talk right now? Play the recorded demo")}</button>

        <p className="text-center text-xs text-ink/75">
          {tr("Your voice and photos are sent to Sarvam AI for processing. This app does not store them. The shopkeepers are simulated and speak with AI-generated voices. Their limits are not market prices.")}
        </p>
      </form>
    </Frame>
  );
}
