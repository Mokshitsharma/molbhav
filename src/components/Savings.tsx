"use client";

import { useState } from "react";
import { logReal, removeReal, setGoal, useHistory } from "@/lib/client/history";
import { formatRupees } from "@/lib/engine/numbers";
import { habits, makeGoal, MAX_GOAL, nextPractice, totalSaved, type Practice } from "@/lib/engine/progress";
import type { ShopkeeperId } from "@/lib/engine/types";
import { GoalBar } from "./GoalBar";
import { KEEPER_NAMES } from "./Keeper";
import { Frame } from "./ui";

const digits = (s: string) => s.replace(/\D/g, "").slice(0, 8);
const IDEAS = [5000, 10_000, 25_000];

export function Savings({ starting, error, onPractice, onBack }: {
  starting: boolean; error: string | null; onPractice: (from: Practice, keeper: ShopkeeperId, tip: string) => void; onBack: () => void;
}) {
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
        <h1 className="font-display text-3xl leading-tight font-extrabold">My savings</h1>

        <section className="rounded-xl bg-marigold px-5 py-4">
          <h2 className="font-display text-lg font-bold">{goal && !over ? `Goal for ${goal.year}` : `Set a goal for ${year}`}</h2>
          <GoalBar />
          {asking ? (
            <form className="mt-2" onSubmit={(e) => { e.preventDefault(); if (g >= 100 && g <= MAX_GOAL) save(g); }}>
              <p className="text-sm">How much do you want to save by paying less than the first price?</p>
              <div className="mt-2 grid grid-cols-3 gap-2">{IDEAS.map((n) => <button type="button" key={n} onClick={() => save(n)} className="rounded-lg border-2 border-ink/30 bg-white py-2 font-semibold">{formatRupees(n)}</button>)}</div>
              <div className="mt-2 flex gap-2"><input className="field mt-0 min-w-0 flex-1" inputMode="numeric" aria-label="Your own goal in rupees" placeholder="Or your own amount" value={amount} onChange={(e) => setAmount(digits(e.target.value))} /><button disabled={g < 100 || g > MAX_GOAL} className="btn px-5">Set</button></div>
            </form>
          ) : <button onClick={() => { setEditing(true); setAmount(String(goal.amount)); }} className="mt-1 text-sm font-semibold underline">Change goal</button>}
        </section>

        <section>
          <h2 className="font-display text-xl font-bold">What you bought</h2>
          <form className="mt-2 grid grid-cols-2 gap-3 text-sm font-semibold" onSubmit={(e) => { e.preventDefault(); if (bought) { logReal({ item: item.trim(), quoted: q, paid: p }); setItem(""); setQuoted(""); setPaid(""); } }}>
            <label className="col-span-2">Item<input className="field" value={item} maxLength={80} onChange={(e) => setItem(e.target.value)} /></label>
            <label>First price (₹)<input className="field" inputMode="numeric" value={quoted} onChange={(e) => setQuoted(digits(e.target.value))} /></label>
            <label>You paid (₹)<input className="field" inputMode="numeric" value={paid} onChange={(e) => setPaid(digits(e.target.value))} /></label>
            {p > q && q > 0 && <p className="col-span-2 font-normal text-chilli">What you paid cannot be more than the first price.</p>}
            <button disabled={!bought} className="btn col-span-2 py-2.5 text-base">{bought ? `Add ${formatRupees(q - p)} saved` : "Add purchase"}</button>
          </form>
          {real.length > 0 && (
            <>
              <ul className="mt-3 divide-y divide-ink/15 rounded-xl bg-white px-4">
                {real.slice(-8).reverse().map((d) => (
                  <li key={d.at} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0"><span className="block truncate font-semibold">{d.item}</span><span className="text-sm text-ink/75"><s>{formatRupees(d.quoted)}</s> {formatRupees(d.paid)}</span></span>
                    <span className="shrink-0 text-right"><b>{formatRupees(d.quoted - d.paid)}</b><button onClick={() => removeReal(d.at)} aria-label={`Remove ${d.item}`} className="block text-sm underline">Remove</button></span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-sm">{formatRupees(totalSaved(real))} in all, from {real.length} {real.length === 1 ? "purchase" : "purchases"} you reported.</p>
            </>
          )}
        </section>

        <section>
          <h2 className="font-display text-xl font-bold">Your bargaining habits</h2>
          {next ? (
            <>
              <div className="mt-2 rounded-xl bg-teal px-5 py-4 text-white">
                <p className="font-semibold">{next.title}</p>
                <p className="mt-0.5">{next.tip}</p>
                <button disabled={starting} onClick={() => onPractice(attempts.at(-1)!, next.keeper, next.tip)} className="btn mt-3 w-full py-3 text-lg">{starting ? "Opening the shop…" : `Practise with ${KEEPER_NAMES[next.keeper]}`}</button>
                {error && <p role="alert" className="mt-2">{error}</p>}
              </div>
              {tricks.length > 0 && (
                <table className="mt-3 w-full text-left">
                  <caption className="pb-1 text-left text-sm">Bluffs you met in practice</caption>
                  <thead><tr className="text-sm"><th className="font-semibold">Trick</th><th className="text-right font-semibold">Met</th><th className="text-right font-semibold">Fell for</th></tr></thead>
                  <tbody>{tricks.map((h) => <tr key={h.tell} className="border-t border-ink/15"><td className="py-1.5 first-letter:uppercase">{h.name}</td><td className="text-right tabular-nums">{h.faced}</td><td className={`text-right font-bold tabular-nums ${h.fell ? "text-chilli" : ""}`}>{h.fell}</td></tr>)}</tbody>
                </table>
              )}
              {scores.length > 2 && (
                <figure className="mt-4">
                  <figcaption className="text-sm">Practice scores, last {scores.length} deals. Latest {scores.at(-1)!.score}, best {Math.max(...scores.map((a) => a.score))}.</figcaption>
                  <div className="mt-1 flex h-20 items-end gap-1 border-b border-ink/30" aria-hidden>
                    {scores.map((a) => <span key={a.at} title={`${a.item}, ${KEEPER_NAMES[a.shopkeeperId]}: ${a.score}/100`} className="max-w-8 flex-1 rounded-t bg-teal" style={{ height: `${Math.max(3, a.score)}%` }} />)}
                  </div>
                </figure>
              )}
            </>
          ) : <p className="mt-1">Finish a practice deal and your habits will show up here.</p>}
        </section>

        <p className="text-sm text-ink/75">Kept only in this browser. Practice deals never count towards your goal.</p>
        <button onClick={onBack} className="self-start font-semibold underline">Back</button>
      </div>
    </Frame>
  );
}
