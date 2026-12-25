"use client";

import Link from "next/link";
import { useState } from "react";
import type { ShopkeeperId } from "@/lib/engine/types";
import { KEEPER_NAMES } from "./Keeper";
import data from "./lab.json";
import { Frame } from "./ui";

const TOP = 25;
const at = (n: number) => `${(Math.max(0, n) / TOP) * 100}%`;
const KEEPERS = Object.keys(KEEPER_NAMES) as ShopkeeperId[];

export function Lab() {
  const [who, setWho] = useState<ShopkeeperId | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const cell = (id: string) => (who === "all" ? data.overall.find((r) => r.strategy === id)! : data.rows.find((r) => r.strategy === id && r.keeper === who)!);
  const rate = (id: string) => {
    const xs = data.rows.filter((r) => r.strategy === id && (who === "all" || r.keeper === who));
    return Math.round(xs.reduce((a, r) => a + r.dealRate, 0) / xs.length);
  };
  const best = data.strategies.reduce((a, b) => (cell(b.id).discount > cell(a.id).discount ? b : a)).id;
  const { bluffCost } = data;
  return (
    <Frame scroll>
      <div className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
        <div>
          <h1 className="font-display text-3xl leading-tight font-medium">&ldquo;Final price&rdquo; is worth one more try</h1>
          <p className="mt-2 text-ink/80">Buyers who politely went on after &ldquo;final&rdquo; got <b className="text-ink">{bluffCost.points} points</b> more discount than buyers who believed it (95% interval {bluffCost.lo} to {bluffCost.hi}).</p>
        </div>
        <p className="rounded-2xl border border-ink/15 bg-white px-4 py-2 text-sm"><b>Simulated.</b> {data.deals.toLocaleString("en-IN")} computer-played bargains against the shopkeepers in this app. We designed those shopkeepers, including that they reward a good reason. This does not measure real shops.</p>

        <section className="rounded-2xl bg-white px-4 pt-4 pb-3 border border-ink/10">
          <h2 className="font-display text-lg leading-snug font-medium">Average discount, by way of bargaining</h2>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Shopkeeper">
            {(["all", ...KEEPERS] as const).map((k) => (
              <button key={k} onClick={() => setWho(k)} aria-pressed={who === k} className={`rounded-full border px-3 py-1 text-sm font-semibold ${who === k ? "border-navy bg-navy text-white" : "border-ink/30"}`}>{k === "all" ? "All three" : KEEPER_NAMES[k]}</button>
            ))}
          </div>
          <ul className="mt-4 space-y-3">
            {data.strategies.map((s) => {
              const c = cell(s.id);
              return (
                <li key={s.id}>
                  <button className="group block w-full text-left" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)} title={`${s.name}: ${c.discount}% off, 95% interval ${c.lo} to ${c.hi}. Deal reached in ${rate(s.id)}% of tries.`}>
                    <span className={`flex justify-between gap-2 text-sm ${s.id === best ? "font-bold" : "font-semibold"}`}><span>{s.name}</span><span className="tabular-nums">{c.discount.toFixed(1)}%</span></span>
                    <span className="relative mt-1 block h-4 border-l border-ink/40">
                      <span className="absolute inset-y-0 left-0 rounded-r bg-navy transition-[width] duration-500 group-hover:opacity-85" style={{ width: at(c.discount) }} />
                      <span aria-hidden className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-saffron" style={{ left: at(c.lo), width: `${((c.hi - c.lo) / TOP) * 100}%`, minWidth: 3 }} />
                    </span>
                  </button>
                  {open === s.id && <p className="mt-1 text-sm text-ink/80">{s.how} Deal reached in {rate(s.id)}% of tries.</p>}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-ink/75">Tap a bar to see how it plays. Orange marks the 95% interval. A try with no deal counts as 0% off.</p>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer font-semibold">See every number</summary>
            <div className="overflow-x-auto"><table className="mt-2 w-full text-left text-xs tabular-nums">
              <thead><tr>{["Shopkeeper", "Way", "Off %", "95%", "Deals %"].map((h) => <th key={h} className="py-1 pr-2">{h}</th>)}</tr></thead>
              <tbody>{data.rows.map((r) => <tr key={r.keeper + r.strategy} className="border-t border-ink/10"><td className="py-1 pr-2">{KEEPER_NAMES[r.keeper as ShopkeeperId]}</td><td className="pr-2">{data.strategies.find((s) => s.id === r.strategy)!.name}</td><td className="pr-2">{r.discount}</td><td className="pr-2 whitespace-nowrap">{r.lo}–{r.hi}</td><td>{r.dealRate}</td></tr>)}</tbody>
            </table></div>
          </details>
        </section>
        <p className="text-sm text-ink/80">Every buyer wanted 20% off and would pay at most 90% of the asking price, except the one who asks once. Each way met the same {data.perCell} versions of each shopkeeper. Seed {data.seed}, so <code>npm run lab</code> gives the same numbers.</p>
        <Link href="/" className="btn py-3 text-center text-lg">Try it yourself</Link>
      </div>
    </Frame>
  );
}
