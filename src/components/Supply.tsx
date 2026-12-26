"use client";

import { useState } from "react";
import type { Quote } from "@/lib/client/api";
import { formatRupees } from "@/lib/engine/numbers";
import { isRate, MAX_PIECES, MIN_PIECES, rateStep } from "@/lib/engine/supply";
import type { ShopkeeperId } from "@/lib/engine/types";
import { Keeper, KEEPER_NAMES } from "./Keeper";
import { LanguagePicker } from "./LanguagePicker";
import { useLang } from "./lang";
import { Frame } from "./ui";

export const STOCK: Quote & { quantity: number } = { item: "Biscuit packets", quantity: 500, askingPrice: 120, targetPrice: 112, shopkeeperId: "stubborn", lang: "hinglish" };
const digits = (s: string) => s.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

/** A shop owner practises buying stock from a company, where one rupee a piece is real money. */
export function Supply({ initial, starting, error, onStart, onBack }: { initial: Quote; starting: boolean; error: string | null; onStart: (q: Quote) => void; onBack: () => void }) {
  const { t, lang } = useLang();
  const from = initial.quantity ? { ...STOCK, ...initial } : STOCK;
  const [keeper, setKeeper] = useState<ShopkeeperId>(from.shopkeeperId);
  const [item, setItem] = useState(from.item);
  const [pieces, setPieces] = useState(String(from.quantity));
  const [asking, setAsking] = useState(String(from.askingPrice));
  const [target, setTarget] = useState(String(from.targetPrice));

  const n = Number(pieces), a = Number(asking), g = Number(target);
  const problem = !item.trim() ? "Enter the item."
    : !Number.isInteger(n) || n < MIN_PIECES || n > MAX_PIECES ? "Enter how many pieces, from 2 to 1,00,000."
    : !isRate(a) ? "Enter the company's rate, from ₹2 to ₹1,00,000. Paise can be 50."
    : !target || !isRate(g) || g >= a ? "Your rate must be below the company's rate. Paise can be 50." : null;
  const small = isRate(a) && rateStep(a) < 1;

  return (
    <Frame scroll>
      <form className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-8" onSubmit={(e) => { e.preventDefault(); if (!problem) onStart({ item: item.trim(), quantity: n, askingPrice: a, targetPrice: g, shopkeeperId: keeper, lang }); }}>
        <div className="text-center">
          <h1 className="font-display text-[2rem] leading-tight font-medium text-balance">{t("Buying stock for your shop?")}</h1>
          <p className="mt-1.5 text-ink/80">{t("Practise with a company salesman before the real one comes.")}</p>
        </div>

        <section className="counter rounded-2xl px-5 py-4 text-center text-white" aria-live="polite">
          {problem ? <p className="py-3 text-saffron">{t(problem)}</p> : <>
            <p className="font-semibold">{small ? t("Saving with 50 paise less per piece") : t("Saving with ₹1 less per piece")}</p>
            <p className="font-display text-5xl leading-tight font-medium text-saffron">{formatRupees(small ? n / 2 : n)}</p>
            <p className="mt-1 text-sm">{t("At your rate you save {amount} on this order of {total}.", { amount: formatRupees((a - g) * n), total: formatRupees(a * n) })}</p>
          </>}
        </section>

        <div className="grid grid-cols-2 gap-3 text-sm font-semibold">
          <label>{t("Item")}<input className="field" value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
          <label>{t("How many pieces")}<input className="field" inputMode="numeric" value={pieces} onChange={(e) => setPieces(e.target.value.replace(/\D/g, ""))} /></label>
          <label>{t("Company's rate for one (₹)")}<input className="field" inputMode="decimal" value={asking} onChange={(e) => setAsking(digits(e.target.value))} /></label>
          <label>{t("Rate you want (₹)")}<input className="field" inputMode="decimal" value={target} onChange={(e) => setTarget(digits(e.target.value))} /></label>
        </div>

        <fieldset>
          <legend className="text-sm font-semibold">{t("Who comes to sell?")}</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {(Object.keys(KEEPER_NAMES) as ShopkeeperId[]).map((id) => (
              <label key={id} className={`stage cursor-pointer rounded-2xl px-1 pt-2 text-center has-focus-visible:outline-3 has-focus-visible:outline-indigo ${keeper === id ? "ring-3 ring-indigo" : "opacity-75"}`}>
                <input type="radio" name="seller" className="sr-only" checked={keeper === id} onChange={() => setKeeper(id)} />
                <span className="mx-auto block h-16 w-fit"><Keeper id={id} mood="idle" /></span>
                <span className="-mx-1 block rounded-b-2xl bg-white py-1 text-sm font-semibold">{KEEPER_NAMES[id]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <LanguagePicker />
        <button disabled={starting || Boolean(problem)} className="btn py-4 text-xl">{starting ? t("Opening the shop…") : t("Bargain for the rate")}</button>
        {error && <p role="alert" className="text-center text-clay">{t(error)}</p>}
        <p className="text-center text-xs text-ink/75">{t("The salesmen are simulated and speak with AI voices. Their limits are not real company rates.")}</p>
        <button type="button" onClick={onBack} className="text-center text-sm font-semibold underline">{t("Back")}</button>
      </form>
    </Frame>
  );
}
