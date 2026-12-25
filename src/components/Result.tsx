"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { codeOf, errorText, post } from "@/lib/client/api";
import { remember, type Attempt } from "@/lib/client/history";
import { shareScore } from "@/lib/client/share";
import { formatRupees } from "@/lib/engine/numbers";
import type { Scorecard } from "@/lib/engine/score";
import type { ShopkeeperId } from "@/lib/engine/types";
import { Keeper, KEEPER_NAMES } from "./Keeper";
import lab from "./lab.json";
import { Frame } from "./ui";

export function Result({ token, item, keeper, onRetry, onChange, onSavings }: {
  token: string; item: string; keeper: ShopkeeperId; onRetry: () => void; onChange: () => void; onSavings: () => void;
}) {
  const [card, setCard] = useState<Scorecard | null>(null);
  const [earlier, setEarlier] = useState<Attempt[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    post<{ card: Scorecard }>("/api/coach", () => JSON.stringify({ token }))
      .then((r) => {
        if (!live) return;
        setEarlier(remember(r.card, item, keeper));
        setCard(r.card);
      })
      .catch((e) => live && setError(codeOf(e)));
    return () => { live = false; };
  }, [token, item, keeper]);

  const actions = (
    <div className="grid grid-cols-2 gap-3">
      <button onClick={onRetry} className="btn py-3 text-lg">Try again</button>
      <button onClick={onChange} className="rounded-[10px] border-2 border-ink/30 bg-white py-3 font-display text-lg font-bold">Change deal</button>
      <button onClick={onSavings} className="col-span-2 py-1 font-semibold underline">See my habits and savings goal</button>
    </div>
  );
  if (!card) {
    return (
      <Frame scroll>
        <div className="flex flex-1 flex-col justify-center gap-4 px-5 text-center">
          <p role="status">{error ? errorText(error) : "Adding up your deal…"}</p>
          {error && actions}
        </div>
      </Frame>
    );
  }
  return <Frame scroll><Card card={card} item={item} keeper={keeper} earlier={earlier}>{actions}</Card></Frame>;
}

export function Card({ card, item, keeper, earlier, children }: {
  card: Scorecard; item: string; keeper: ShopkeeperId; earlier: Attempt[]; children?: React.ReactNode;
}) {
  const last = earlier.at(-1);
  const change = last ? card.score - last.score : null;
  const bluffs = card.claims.filter((c) => c.bluff);
  const caught = bluffs.filter((c) => c.caught).length;
  const name = KEEPER_NAMES[keeper];
  const tried = lab.rows.filter((r) => r.keeper === keeper);
  const believe = tried.find((r) => r.strategy === "believe")!;
  const winner = tried.reduce((a, b) => (b.discount > a.discount ? b : a));
  const top = { name: lab.strategies.find((s) => s.id === winner.strategy)!.name, discount: winner.discount };
  return (
    <div className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-8">
      <div className="flex items-end justify-between gap-4 border-b-[5px] border-[#8a4e30]">
        <div className="h-28 shrink-0"><Keeper id={keeper} mood="idle" /></div>
        <div className="pb-2 text-right">
          <p className="font-display text-6xl leading-none font-extrabold">{card.score}<span className="text-2xl">/100</span></p>
          <p className="text-sm font-semibold">
            {change === null ? "First attempt on this quote" : change === 0 ? "Same as last time" : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} from last time`}
          </p>
        </div>
      </div>

      <div className="tag px-7 py-3">
        <p className="text-sm font-semibold">{item}</p>
        <p className="font-display text-2xl font-extrabold">
          {card.finalPrice === null ? "No deal" : <><s className="font-bold opacity-60">{formatRupees(card.askingPrice)}</s> {formatRupees(card.finalPrice)}</>}
        </p>
        <p>
          {card.finalPrice === null ? `Your target was ${formatRupees(card.targetPrice)}.` : <><b>Practice savings {formatRupees(card.practiceSavings)}</b>. {card.hitTarget ? "Target reached." : `Target was ${formatRupees(card.targetPrice)}.`}</>}
        </p>
      </div>

      <section className="rounded-xl bg-teal px-5 py-4 text-white">
        <h2 className="font-display text-xl font-bold">The bluff reveal</h2>
        {card.claims.length === 0 ? <p className="mt-1">{name} never said &ldquo;final&rdquo; this time.</p> : (
          <>
            <p className="mt-1">
              {name} said &ldquo;final&rdquo; {card.claims.length === 1 ? "once" : `${card.claims.length} times`}.{" "}
              {bluffs.length === 0 ? "It was the truth." : <b>{bluffs.length === card.claims.length && bluffs.length === 1 ? "It was a bluff" : `${bluffs.length} ${bluffs.length === 1 ? "was a bluff" : "were bluffs"}`}, and you caught {caught}.</b>}
            </p>
            <ul className="mt-2 space-y-1.5">
              {card.claims.map((c, i) => (
                <li key={i} className="flex items-center justify-between rounded-lg bg-white/10 px-3 py-1.5">
                  <span>&ldquo;{formatRupees(c.price)}, final&rdquo;</span>
                  <b className={c.bluff ? "text-marigold" : ""}>{c.bluff ? (c.caught ? "Bluff, caught" : "Bluff, missed") : "True"}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <dl className="divide-y divide-ink/15 rounded-xl bg-white px-5">
        <div className="py-3"><dt className="text-sm font-semibold text-teal">Your best line</dt><dd>{card.bestLine ? <>&ldquo;{card.bestLine.text}&rdquo; <span className="whitespace-nowrap font-semibold">took off {formatRupees(card.bestLine.drop)}</span></> : "No line moved the price this time."}</dd></div>
        <div className="py-3"><dt className="text-sm font-semibold text-chilli">Biggest mistake</dt><dd>{card.mistakeText}</dd></div>
        <div className="py-3"><dt className="text-sm font-semibold text-teal">Say this next time</dt><dd className="text-lg font-semibold">&ldquo;{card.betterLine}&rdquo;</dd></div>
      </dl>

      {card.hitTarget && keeper !== "stubborn" && <p className="text-center">Ready for a harder one? Try <b>Gupta ji</b>, or set a lower target.</p>}
      {children}
      <button onClick={() => void shareScore(card, item, name)} className="rounded-[10px] border-2 border-teal bg-white py-3 font-display text-lg font-bold text-teal">Share my scorecard</button>
      <p className="text-sm text-ink/80"><b>What works on {name}?</b> In {lab.perCell} simulated bargains, &ldquo;{top.name.toLowerCase()}&rdquo; got {top.discount}% off on average. Believing the first &ldquo;final&rdquo; got {believe.discount}%. <Link href="/lab" className="font-semibold underline">See the Strategy Lab</Link></p>
      <details className="text-sm">
        <summary className="cursor-pointer text-ink/75">How this score works</summary>
        <p className="mt-1">Price {card.parts.price}/60, reasons {card.parts.reasons}/15, bluffs {card.parts.bluffs}/15, conduct {card.parts.conduct}/10. The score is calculated in code. This was a practice deal, so no real money was saved.</p>
      </details>
    </div>
  );
}
