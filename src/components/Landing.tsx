"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import type { Quote } from "@/lib/client/api";
import { realDeals } from "@/lib/client/history";
import { formatRupees } from "@/lib/engine/numbers";
import type { Language } from "@/lib/engine/reply";
import type { ShopkeeperId } from "@/lib/engine/types";
import { Keeper, KEEPER_NAMES } from "./Keeper";
import { Frame } from "./ui";

export const SAMPLE: Quote = { item: "Mixer grinder", askingPrice: 4500, targetPrice: 3600, shopkeeperId: "friendly", lang: "hinglish" };
const MANNER: Record<ShopkeeperId, string> = { friendly: "Warm, patient", stubborn: "Proud, slow to move", fast: "Quick, bluffs a lot" };
const LANGS: [Language, string][] = [["hinglish", "Hinglish"], ["hi", "हिन्दी"], ["en", "English"]];

const noop = () => () => {};

export function Landing({ initial, starting, error, onStart, onDemo, onBill, onShop }: {
  initial: Quote; starting: boolean; error: string | null; onStart: (q: Quote) => void; onDemo: () => void; onBill: () => void; onShop: () => void;
}) {
  const [keeper, setKeeper] = useState<ShopkeeperId>(initial.shopkeeperId);
  const [lang, setLang] = useState<Language>(initial.lang);
  const [item, setItem] = useState(initial.item);
  const [asking, setAsking] = useState(String(initial.askingPrice));
  const [target, setTarget] = useState(String(initial.targetPrice));

  // Read on the client only; the server renders zero.
  const real = useSyncExternalStore(noop, () => realDeals().reduce((n, d) => n + d.quoted - d.paid, 0), () => 0);

  const a = Number(asking), t = Number(target);
  const problem = !item.trim() ? "Enter the item." : !Number.isInteger(a) || a < 10 || a > 10_000_000 ? "Enter a quoted price from ₹10 to ₹1,00,00,000."
    : !Number.isInteger(t) || t < 1 || t >= a ? "Your target must be below the quoted price." : null;

  return (
    <Frame scroll>
      <form className="flex flex-1 flex-col gap-5 px-5 pt-4 pb-8" onSubmit={(e) => { e.preventDefault(); if (!problem) onStart({ item: item.trim(), askingPrice: a, targetPrice: t, shopkeeperId: keeper, lang }); }}>
        <div className="text-center">
          <h1 className="font-display text-[2rem] leading-tight font-extrabold text-balance">Practise the bargain before you pay</h1>
          <p className="mt-1.5 text-ink/80">Talk to a shopkeeper who bluffs. Learn when &ldquo;final price&rdquo; is not final.</p>
        </div>

        <fieldset>
          <legend className="sr-only">Choose a shopkeeper</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(KEEPER_NAMES) as ShopkeeperId[]).map((id) => (
              <label key={id} className={`cursor-pointer overflow-hidden rounded-xl border-[3px] bg-white text-center has-focus-visible:outline-3 has-focus-visible:outline-teal ${keeper === id ? "border-chilli" : "border-transparent"}`}>
                <input type="radio" name="keeper" className="sr-only" checked={keeper === id} onChange={() => setKeeper(id)} />
                <span className="flex h-20 items-end justify-center overflow-hidden pt-2"><Keeper id={id} mood="idle" /></span>
                <span className="block px-1 pt-1 font-display font-bold">{KEEPER_NAMES[id]}</span>
                <span className="block px-1 pb-2 text-xs leading-tight text-ink/75">{MANNER[id]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <button disabled={starting || Boolean(problem)} className="btn py-4 text-xl">{starting ? "Opening the shop…" : "Bargain now"}</button>
        {(error || problem) && <p role="alert" className="text-center text-chilli">{error ?? problem}</p>}

        <details className="tag px-7 py-3" open={initial !== SAMPLE}>
          <summary className="cursor-pointer">
            <span className="text-sm font-semibold">{item === SAMPLE.item && a === SAMPLE.askingPrice ? "Sample quote: " : "Your quote: "}{item || "…"}</span>
            <span className="block"><b className="font-display text-2xl">{Number.isFinite(a) ? formatRupees(a) : "–"}</b> · target {Number.isFinite(t) ? formatRupees(t) : "–"}</span>
            <span className="text-sm underline">Use my own item and price</span>
          </summary>
          <div className="mt-3 grid grid-cols-2 gap-3 pb-1 text-sm font-semibold">
            <label className="col-span-2">Item<input className="field" value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
            <label>Quoted price (₹)<input className="field" inputMode="numeric" value={asking} onChange={(e) => setAsking(e.target.value.replace(/\D/g, ""))} /></label>
            <label>Your target (₹)<input className="field" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} /></label>
          </div>
        </details>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onBill} className="rounded-xl bg-teal px-4 py-3 text-left text-white"><b className="font-display text-lg">Check a bill</b><span className="block text-sm leading-snug opacity-90">Find add-on fees and adding mistakes</span></button>
          <button type="button" onClick={onShop} className="rounded-xl bg-teal px-4 py-3 text-left text-white"><b className="font-display text-lg">At the shop now</b><span className="block text-sm leading-snug opacity-90">Get the next line to say, live</span></button>
        </div>
        {real > 0 && <p className="text-center font-semibold">You reported saving {formatRupees(real)} at real shops.</p>}

        <fieldset className="flex items-center justify-center gap-2">
          <legend className="sr-only">Language</legend>
          {LANGS.map(([id, label]) => (
            <label key={id} className={`cursor-pointer rounded-full border-2 px-4 py-1.5 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-teal ${lang === id ? "border-teal bg-teal text-white" : "border-ink/25 bg-white"}`}>
              <input type="radio" name="lang" className="sr-only" checked={lang === id} onChange={() => setLang(id)} />{label}
            </label>
          ))}
        </fieldset>

        <p className="text-center text-xs text-ink/75">
          Your voice is sent to Sarvam AI for processing. This app does not store recordings. The shopkeepers are simulated and speak with AI-generated voices. Their limits are not market prices.
        </p>
        <button type="button" onClick={onDemo} className="text-center text-sm font-semibold underline">Can&apos;t talk right now? Play the recorded demo</button>
        <Link href="/lab" className="text-center text-sm font-semibold underline">Which way of bargaining works? See the Strategy Lab</Link>
      </form>
    </Frame>
  );
}
