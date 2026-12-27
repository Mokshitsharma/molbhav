"use client";

import { useState } from "react";
import { logReal, removeReal, setGoal, useHistory } from "@/lib/client/history";
import { formatRupees } from "@/lib/engine/numbers";
import { habits, makeGoal, MAX_GOAL, nextPractice, totalSaved, type Practice } from "@/lib/engine/progress";
import type { ShopkeeperId } from "@/lib/engine/types";
import { GoalBar } from "./GoalBar";
import { KEEPER_NAMES } from "./Keeper";
import { useLang } from "./lang";
import { Frame } from "./ui";

const digits = (s: string) => s.replace(/\D/g, "").slice(0, 8);
export const IDEAS = [5000, 10_000, 25_000];

export function Savings({ starting, error, onPractice, onBack }: {
  starting: boolean; error: string | null; onPractice: (from: Practice, keeper: ShopkeeperId, tip: string) => void; onBack: () => void;
}) {
  const { t } = useLang();
  const { goal, real, attempts } = useHistory();
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const [item, setItem] = useState("");
  const [quoted, setQuoted] = useState("");
  const [paid, setPaid] = useState("");

  const over = goal !== null && now >= new Date(goal.year + 1, 0, 1).getTime();
  const asking = !goal || editing || over;
  const year = makeGoal(1, over ? goal : null, now).year;
  const g = Number(amount), q = Number(quoted), p = Number(paid);
  const bought = item.trim() !== "" && q > 0 && p > 0 && p <= q;
  const next = nextPractice(attempts);
  const tricks = habits(attempts);
  const scores = attempts.slice(-10);
  const save = (n: number) => { setGoal(n); setEditing(false); setAmount(""); };

  return (
    <Frame scroll>
      <div className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
        <h1 className="font-display text-3xl leading-tight font-medium">{t("My savings")}</h1>

        <section className="stage rounded-2xl px-5 py-4 shadow-soft">
          <h2 className="font-display text-lg font-medium">{goal && !over ? t("Goal for {year}", { year: goal.year }) : t("Set a goal for {year}", { year })}</h2>
          <GoalBar />
          {asking ? (
            <form className="mt-2" onSubmit={(e) => { e.preventDefault(); if (g >= 100 && g <= MAX_GOAL) save(g); }}>
              <p className="text-sm">{t("How much do you want to save by paying less than the first price?")}</p>
              <div className="mt-2 grid grid-cols-3 gap-2">{IDEAS.map((n) => <button type="button" key={n} onClick={() => save(n)} className="rounded-lg border border-ink/15 bg-white py-2 font-semibold">{formatRupees(n)}</button>)}</div>
              <div className="mt-2 flex flex-wrap gap-2"><input className="field mt-0 min-w-40 flex-1" inputMode="numeric" aria-label={t("Or your own amount")} placeholder={t("Or your own amount")} value={amount} onChange={(e) => setAmount(digits(e.target.value))} /><button disabled={g < 100 || g > MAX_GOAL} className="btn px-5 py-2.5">{t("Save goal")}</button></div>
            </form>
          ) : <button onClick={() => { setEditing(true); setAmount(String(goal.amount)); }} className="mt-1 text-sm font-semibold underline">{t("Change goal")}</button>}
        </section>

        <section>
          <h2 className="font-display text-xl font-medium">{t("What you bought")}</h2>
          <form className="mt-2 grid grid-cols-2 items-end gap-3 text-sm font-semibold" onSubmit={(e) => { e.preventDefault(); if (bought) { logReal({ item: item.trim(), quoted: q, paid: p }); setItem(""); setQuoted(""); setPaid(""); } }}>
            <label className="col-span-2">{t("Item")}<input className="field" value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
            <label>{t("First price (₹)")}<input className="field" inputMode="numeric" value={quoted} onChange={(e) => setQuoted(digits(e.target.value))} /></label>
            <label>{t("You paid (₹)")}<input className="field" inputMode="numeric" value={paid} onChange={(e) => setPaid(digits(e.target.value))} /></label>
            {p > q && q > 0 && <p className="col-span-2 font-normal text-clay">{t("What you paid cannot be more than the first price.")}</p>}
            <button disabled={!bought} className="btn col-span-2 py-2.5 text-base">{bought ? t("Add {amount} saved", { amount: formatRupees(q - p) }) : t("Add purchase")}</button>
          </form>
          {real.length > 0 && (
            <>
              <ul className="mt-3 divide-y divide-ink/15 rounded-2xl bg-white px-4 border border-ink/10">
                {real.slice(-8).reverse().map((d) => (
                  <li key={d.at} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0"><span className="block truncate font-semibold">{d.item}</span><span className="text-sm text-ink/75"><s>{formatRupees(d.quoted)}</s> {formatRupees(d.paid)}</span></span>
                    <span className="shrink-0 text-right"><b>{formatRupees(d.quoted - d.paid)}</b><button onClick={() => removeReal(d.at)} aria-label={`${t("Remove")} ${d.item}`} className="block text-sm underline">{t("Remove")}</button></span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-sm">{t("Total saved on purchases you reported: {amount}", { amount: formatRupees(totalSaved(real)) })}</p>
            </>
          )}
        </section>

        <section>
          <h2 className="font-display text-xl font-medium">{t("Your bargaining habits")}</h2>
          {next ? (
            <>
              <div className="mt-2 rounded-2xl counter px-5 py-4 text-white">
                <p className="font-semibold">{t(next.title, next.values && { ...next.values, trick: t(String(next.values.trick)) })}</p>
                <p className="mt-0.5">{t(next.tip)}</p>
                <button disabled={starting} onClick={() => onPractice(attempts.at(-1)!, next.keeper, next.tip)} className="btn-2 mt-3 w-full py-3 text-lg">{starting ? t("Opening the shop…") : t("Practise with {name}", { name: KEEPER_NAMES[next.keeper] })}</button>
                {error && <p role="alert" className="mt-2">{t(error)}</p>}
              </div>
              {tricks.length > 0 && (
                <table className="mt-3 w-full text-left">
                  <caption className="pb-1 text-left text-sm">{t("Bluffs you met in practice")}</caption>
                  <thead><tr className="text-sm"><th className="font-semibold">{t("Trick")}</th><th className="text-right font-semibold">{t("Met")}</th><th className="text-right font-semibold">{t("Fell for")}</th></tr></thead>
                  <tbody>{tricks.map((h) => <tr key={h.tell} className="border-t border-ink/15"><td className="py-1.5 first-letter:uppercase">{t(h.name)}</td><td className="text-right tabular-nums">{h.faced}</td><td className={`text-right font-bold tabular-nums ${h.fell ? "text-clay" : ""}`}>{h.fell}</td></tr>)}</tbody>
                </table>
              )}
              {scores.length > 2 && (
                <figure className="mt-4">
                  <figcaption className="text-sm">{t("Practice scores. Latest {latest}, best {best}.", { latest: scores.at(-1)!.score, best: Math.max(...scores.map((a) => a.score)) })}</figcaption>
                  <div className="mt-1 flex h-20 items-end gap-1 border-b border-ink/30" aria-hidden>
                    {scores.map((a) => <span key={a.at} title={`${a.item}, ${KEEPER_NAMES[a.shopkeeperId]}: ${a.score}/100`} className="max-w-8 flex-1 rounded-t bg-navy" style={{ height: `${Math.max(3, a.score)}%` }} />)}
                  </div>
                </figure>
              )}
            </>
          ) : <p className="mt-1">{t("Finish a practice deal and your habits will show up here.")}</p>}
        </section>

        <p className="text-sm text-ink/75">{t("Kept only in this browser. Practice deals never count towards your goal.")}</p>
        <button onClick={onBack} className="self-start font-semibold underline">{t("Back")}</button>
      </div>
    </Frame>
  );
}
