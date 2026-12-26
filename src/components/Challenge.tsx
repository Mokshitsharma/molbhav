"use client";

import { useEffect, useState } from "react";
import { codeOf, errorText, post } from "@/lib/client/api";
import { whoWon, type Played, type PublicChallenge } from "@/lib/engine/challenge";
import { formatRupees } from "@/lib/engine/numbers";
import { Keeper, KEEPER_NAMES } from "./Keeper";
import { LanguagePicker } from "./LanguagePicker";
import { useLang } from "./lang";
import { Frame } from "./ui";

/** The first screen a friend sees after opening a "Beat my bargain" link. */
export function Challenge({ token, starting, error, onStart, onHome }: {
  token: string; starting: boolean; error: string | null; onStart: (c: PublicChallenge) => void; onHome: () => void;
}) {
  const { t } = useLang();
  const [c, setC] = useState<PublicChallenge | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    post<PublicChallenge>("/api/challenge", () => JSON.stringify({ token }))
      .then((r) => { if (live) setC(r); })
      .catch((e) => { if (live) setFailed(codeOf(e)); });
    return () => { live = false; };
  }, [token]);

  if (!c) {
    return (
      <Frame scroll>
        <div className="flex flex-1 flex-col justify-center gap-4 px-5 text-center">
          <p role="status">{failed === "expired" ? t("This challenge link has ended. You can still bargain on your own.") : failed ? t(errorText(failed)) : t("Opening the challenge…")}</p>
          {failed && <button onClick={onHome} className="btn py-3 text-lg">{t("Open MolBhav")}</button>}
        </div>
      </Frame>
    );
  }
  const p = c.played;
  return (
    <Frame scroll>
      <div className="flex flex-1 flex-col gap-5 px-5 pt-4 pb-8">
        <div className="text-center">
          <h1 className="font-display text-[2rem] leading-tight font-medium text-balance">{t("Can you beat your friend's bargain?")}</h1>
          <p className="mt-1.5 text-ink/80">{t("Same shopkeeper, same item, same secret lowest price.")}</p>
        </div>
        <div className="flex items-end justify-between gap-3 stage -mx-5 px-5 pt-3">
          <div className="h-28 shrink-0"><Keeper id={c.shopkeeperId} mood="idle" /></div>
          <div className="tag mb-3 px-6 py-2.5 text-right">
            <p className="max-w-44 truncate text-sm font-semibold">{c.item}</p>
            <p className="font-display text-3xl leading-tight font-medium">{formatRupees(c.askingPrice)}</p>
            {c.quantity && <p className="text-xs font-semibold">{t("{n} pieces", { n: c.quantity.toLocaleString("en-IN") })}</p>}
            <p className="text-xs">{KEEPER_NAMES[c.shopkeeperId]}</p>
          </div>
        </div>
        <section className="rounded-2xl counter px-5 py-4 text-center text-white">
          <h2 className="font-semibold">{t("Price to beat")}</h2>
          <p className="font-display text-4xl font-medium text-saffron">{p.finalPrice === null ? t("No deal") : formatRupees(p.finalPrice)}</p>
          {p.bluffs > 0 && <p className="mt-1 text-sm">{t("Bluffs caught: {n} of {all}", { n: p.caught, all: p.bluffs })}</p>}
        </section>
        <LanguagePicker />
        <button onClick={() => onStart(c)} disabled={starting} className="btn py-4 text-xl">{starting ? t("Opening the shop…") : t("Take the challenge")}</button>
        {error && <p role="alert" className="text-center text-clay">{t(error)}</p>}
        <p className="text-center text-xs text-ink/75">{t("Your voice is sent to Sarvam AI for processing. This is a practice game with an AI shopkeeper, and no real money is involved.")}</p>
        <button onClick={onHome} className="text-center text-sm font-semibold underline">{t("What is MolBhav?")}</button>
      </div>
    </Frame>
  );
}

/** Both results side by side, on the friend's scorecard. */
export function Versus({ me, friend }: { me: Played; friend: Played }) {
  const { t } = useLang();
  const won = whoWon(me, friend);
  const row = (name: string, p: Played, best: boolean) => (
    <div className={`rounded-lg px-3 py-2 ${best ? "bg-saffron text-ink" : "bg-white/10"}`}>
      <dt className="text-sm font-semibold">{name}</dt>
      <dd className="font-display text-2xl leading-tight font-medium">{p.finalPrice === null ? t("No deal") : formatRupees(p.finalPrice)}</dd>
      <dd className="text-sm">{p.score}/100</dd>
    </div>
  );
  return (
    <section className="rounded-2xl counter px-5 py-4 text-white">
      <h2 className="font-display text-2xl font-medium">{won === "me" ? t("You won the bargain!") : won === "friend" ? t("Your friend won this one") : t("It's a tie")}</h2>
      <dl className="mt-2 grid grid-cols-2 gap-3">{row(t("You"), me, won === "me")}{row(t("Your friend"), friend, won === "friend")}</dl>
      {me.finalPrice === friend.finalPrice && won !== "tie" && <p className="mt-2 text-sm">{t("Same price, so the better score wins.")}</p>}
    </section>
  );
}

/** Sends the same deal to a friend, with the result to beat. */
export function ChallengeButton({ token, item, askingPrice, finalPrice }: { token: string; item: string; askingPrice: number; finalPrice: number | null }) {
  const { t } = useLang();
  const [sent, setSent] = useState<"copied" | "manual" | null>(null);
  const link = () => `${location.origin}/?c=${token}`;
  async function send() {
    const words = finalPrice === null ? t("I could not get a deal on this: {item}. Can you?", { item }) : t("I got this from {first} down to {last}: {item}. Can you beat me?", { first: formatRupees(askingPrice), last: formatRupees(finalPrice), item });
    const text = `${words} ${link()}`;
    if (matchMedia("(pointer: coarse)").matches && "share" in navigator) {
      try { await navigator.share({ text }); return; } catch (e) { if ((e as DOMException).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); setSent("copied"); } catch { setSent("manual"); }
  }
  return (
    <div>
      <button onClick={() => void send()} className="btn w-full py-3.5 text-lg">{t("Challenge a friend")}</button>
      <p className="mt-2 text-center text-sm" role="status">{sent === "copied" ? t("Message copied. Paste it to a friend.") : sent === "manual" ? t("Copy this link:") : t("They get the same shopkeeper and the same secret lowest price.")}</p>
      {sent === "manual" && <input readOnly value={link()} onFocus={(e) => e.target.select()} aria-label={t("Copy this link:")} className="field" />}
    </div>
  );
}
