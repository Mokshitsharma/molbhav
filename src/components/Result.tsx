"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { codeOf, errorText, post, type Moment, type SessionReply } from "@/lib/client/api";
import { remember, type Attempt } from "@/lib/client/history";
import { shareScore } from "@/lib/client/share";
import { played, type Played } from "@/lib/engine/challenge";
import { revealFace } from "@/lib/client/face";
import { formatRupees } from "@/lib/engine/numbers";
import type { Scorecard } from "@/lib/engine/score";
import type { ShopkeeperId } from "@/lib/engine/types";
import { FEEDBACK_ON, FeedbackForm } from "./Feedback";
import { ChallengeButton, Versus } from "./Challenge";
import { Keeper, KEEPER_NAMES } from "./Keeper";
import lab from "./lab.json";
import { useLang } from "./lang";
import { Frame } from "./ui";
import { Work, type DealWork } from "./Work";

export function Result({ token, moments, work, onReplay, item, keeper, onRetry, onChange, onSavings, onShop, rival }: {
  token: string; moments: Moment[]; work?: DealWork; onReplay: (first: SessionReply, back: Moment[]) => void; item: string; keeper: ShopkeeperId; onRetry: () => void; onChange: () => void; onSavings: () => void; onShop: () => void; /** The friend's result, when this deal came from their link. */ rival: Played | null;
}) {
  const { t } = useLang();
  const [card, setCard] = useState<Scorecard | null>(null);
  const [earlier, setEarlier] = useState<Attempt[]>([]);
  const [dare, setDare] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replay, setReplay] = useState(false);
  const [going, setGoing] = useState(false);

  useEffect(() => {
    let live = true;
    post<{ card: Scorecard; challenge: string | null; replay: boolean }>("/api/coach", () => JSON.stringify({ token }))
      .then((r) => {
        if (!live) return;
        // A replay is practice on a known moment, so it is not kept with the real attempts.
        if (!r.replay) setEarlier(remember(r.card, item, keeper));
        setReplay(r.replay);
        setDare(r.challenge);
        setCard(r.card);
      })
      .catch((e) => live && setError(codeOf(e)));
    return () => { live = false; };
  }, [token, item, keeper]);

  /** Back to the last time she said "final" at this price, before the buyer answered. */
  const at = (price: number) => moments.findLastIndex((m) => m.price === price);
  async function goBack(price: number) {
    const i = at(price);
    if (going || i < 0) return;
    setGoing(true);
    setError(null);
    try {
      const first = await post<SessionReply>("/api/replay", () => JSON.stringify({ result: token, moment: moments[i]!.token }));
      onReplay(first, moments.slice(0, i + 1));
    } catch (e) {
      setError(codeOf(e));
      setGoing(false);
    }
  }

  const actions = (
    <div className="grid grid-cols-2 gap-3">
      {card && dare && <div className="col-span-2"><ChallengeButton token={dare} item={item} askingPrice={card.askingPrice} finalPrice={card.finalPrice} /></div>}
      <button onClick={onRetry} className={`${dare ? "btn-2" : "btn"} py-3 text-lg`}>{t("Try again")}</button>
      <button onClick={onChange} className="btn-2 py-3 text-lg">{t("Change deal")}</button>
      {card && !card.quantity && (
        <section className="col-span-2 mt-1 rounded-2xl border border-ink/15 bg-white px-5 py-4">
          <h2 className="font-display text-xl font-medium text-navy">{t("Buying it for real?")}</h2>
          <p className="mt-0.5">{t("Take your target of {price} into the shop. The app gives you one line to say at a time.", { price: formatRupees(card.targetPrice) })}</p>
          <button onClick={onShop} className="mt-3 w-full btn py-3 text-lg">{t("Help me at the shop")}</button>
        </section>
      )}
      {card && FEEDBACK_ON && (
        <details className="col-span-2 rounded-2xl border border-ink/15 bg-white px-5 py-3">
          <summary className="cursor-pointer font-display text-lg font-medium">{t("Tell us what you think")}</summary>
          <div className="mt-3"><FeedbackForm /></div>
        </details>
      )}
      <button onClick={onSavings} className="col-span-2 py-1 font-semibold underline">{t("See my habits and savings goal")}</button>
    </div>
  );
  if (!card) {
    return (
      <Frame scroll>
        <div className="flex flex-1 flex-col justify-center gap-4 px-5 text-center">
          <p role="status">{t(error ? errorText(error) : "Adding up your deal…")}</p>
          {error && actions}
        </div>
      </Frame>
    );
  }
  return <Frame scroll><Card card={card} item={item} keeper={keeper} earlier={earlier} rival={replay ? null : rival} replay={replay} onReplay={(price) => (at(price) < 0 ? null : () => void goBack(price))} problem={error}>{actions}{work && <Work work={work} />}</Card></Frame>;
}

/** The Strategy Lab's winning ways, as full sentences so they can be translated. */
const WAYS: Record<string, string> = {
  hold: "In {runs} simulated bargains, buyers who kept going after “final” got {discount}% off on average.",
  reasons: "In {runs} simulated bargains, buyers who kept going and gave true reasons got {discount}% off on average.",
  walk: "In {runs} simulated bargains, buyers who gave true reasons and then started to leave got {discount}% off on average.",
};

export function Card({ card, item, keeper, earlier, rival = null, replay = false, onReplay, problem = null, children }: {
  card: Scorecard; item: string; keeper: ShopkeeperId; earlier: Attempt[]; rival?: Played | null; replay?: boolean; /** What the button beside a missed bluff does, or null for no button. */ onReplay?: (price: number) => (() => void) | null; problem?: string | null; children?: React.ReactNode;
}) {
  const { t } = useLang();
  const last = earlier.at(-1);
  const change = last ? card.score - last.score : null;
  const bluffs = card.claims.filter((c) => c.bluff);
  const caught = bluffs.filter((c) => c.caught).length;
  const name = KEEPER_NAMES[keeper];
  const tried = lab.rows.filter((r) => r.keeper === keeper);
  const believe = tried.find((r) => r.strategy === "believe")!;
  const winner = tried.reduce((a, b) => (b.discount > a.discount ? b : a));
  const way = WAYS[winner.strategy];
  return (
    <div className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-8">
      <div className="flex items-end justify-between gap-4 stage -mx-5 px-5 pt-3">
        <div className="h-28 shrink-0"><Keeper id={keeper} mood="idle" face={revealFace(card.claims, card.finalPrice)} /></div>
        <div className="pb-2 text-right">
          <p className="text-6xl leading-none font-medium tracking-tight tabular-nums">{card.score}<span className="text-2xl">/100</span></p>
          <p className="text-sm font-semibold">
            {replay ? t("Replay. This score is not saved.") : change === null ? t("First attempt on this quote") : change === 0 ? t("Same as last time") : t(change > 0 ? "Up {n} from last time" : "Down {n} from last time", { n: Math.abs(change) })}
          </p>
        </div>
      </div>

      {rival && <Versus me={played(card)} friend={rival} />}

      <div className="tag px-7 py-3">
        <p className="text-sm font-semibold">{item}{card.quantity ? `, ${t("{n} pieces", { n: card.quantity.toLocaleString("en-IN") })}` : ""}</p>
        <p className="font-display text-2xl font-medium">
          {card.finalPrice === null ? t("No deal") : <><s className="opacity-60">{formatRupees(card.askingPrice)}</s> {formatRupees(card.finalPrice)}</>}
        </p>
        <p>
          {card.finalPrice !== null && <><b>{t("Practice savings {amount}", { amount: formatRupees(card.practiceSavings * (card.quantity ?? 1)) })}</b>. </>}{card.hitTarget ? t("Target reached.") : t("Your target was {price}.", { price: formatRupees(card.targetPrice) })}
        </p>
        {card.quantity && card.finalPrice !== null && !card.hitTarget && <p className="mt-1 font-semibold text-clay">{t("Your rate would have saved {amount} more.", { amount: formatRupees((card.finalPrice - card.targetPrice) * card.quantity) })}</p>}
      </div>

      <section className="rounded-2xl counter px-5 py-4 text-white">
        <h2 className="font-display text-xl font-medium">{t("The bluff reveal")}</h2>
        {card.claims.length === 0 ? <p className="mt-1">{t("{name} never said “final” this time.", { name })}</p> : (
          <>
            <p className="mt-1">
              {card.claims.length === 1 ? t("{name} said “final” once.", { name }) : t("{name} said “final” {n} times.", { name, n: card.claims.length })}{" "}
              <b>{bluffs.length === 0 ? t("It was the truth.") : t("Bluffs: {n}. You caught {caught}.", { n: bluffs.length, caught })}</b>
            </p>
            <ul className="mt-2 space-y-1.5">
              {card.claims.map((c, i) => {
                const back = c.bluff && !c.caught ? onReplay?.(c.price) : null;
                return <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg bg-white/10 px-3 py-1.5">
                  <span>&ldquo;{formatRupees(c.price)}, final&rdquo;</span>
                  <b className={c.bluff ? "text-saffron" : ""}>{c.bluff ? (c.caught ? t("Bluff, caught") : t("Bluff, missed")) : t("True")}</b>
                  {back && <button onClick={back} className="mt-1.5 mb-1 w-full rounded-full bg-white px-4 py-2 font-semibold text-navy">{t("Replay this moment")}</button>}
                </li>;
              })}
            </ul>
            {problem && <p role="alert" className="mt-2">{t(errorText(problem))}</p>}
          </>
        )}
      </section>

      <dl className="divide-y divide-ink/15 rounded-2xl bg-white px-5 border border-ink/10">
        <div className="py-3"><dt className="text-sm font-semibold text-navy">{t("Your best line")}</dt><dd>{card.bestLine ? <>&ldquo;{card.bestLine.text}&rdquo; <span className="whitespace-nowrap font-semibold">{t("took off {amount}", { amount: formatRupees(card.bestLine.drop) })}</span></> : t("No line moved the price this time.")}</dd></div>
        <div className="py-3"><dt className="text-sm font-semibold text-clay">{t("Biggest mistake")}</dt><dd>{t(card.mistakeText)}</dd></div>
        <div className="py-3"><dt className="text-sm font-semibold text-navy">{t("Say this next time")}</dt><dd className="text-lg font-semibold">&ldquo;{card.betterLine}&rdquo;</dd></div>
      </dl>

      {card.hitTarget && keeper !== "stubborn" && <p className="text-center">{t("Ready for a harder one? Try {name}, or set a lower target.", { name: KEEPER_NAMES.stubborn })}</p>}
      {children}
      {!replay && <button onClick={() => void shareScore(card, item, name)} className="btn-2 py-3 text-lg">{t("Share my scorecard")}</button>}
      {!card.quantity && way && <p className="text-sm text-ink/80"><b>{t("What works on {name}?", { name })}</b> {t(way, { runs: lab.perCell, discount: winner.discount })} {t("Buyers who agreed at the first “final” got only {discount}% off.", { discount: believe.discount })} <Link href="/lab" className="font-semibold underline">{t("See the Strategy Lab")}</Link></p>}
      <p className="text-sm text-ink/80">{t("The secret lowest price is picked at random for every new deal, then locked. The AI that speaks is never told it.")}</p>
      <details className="text-sm">
        <summary className="cursor-pointer text-ink/75">{t("How this score works")}</summary>
        <p className="mt-1">{t("Price {a}/60, reasons {b}/15, bluffs {c}/15, politeness {d}/10. The score is calculated in code. This was a practice deal, so no real money was saved.", { a: card.parts.price, b: card.parts.reasons, c: card.parts.bluffs, d: card.parts.conduct })}</p>
      </details>
    </div>
  );
}
