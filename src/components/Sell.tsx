"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { codeOf, errorText, post, warmUp } from "@/lib/client/api";
import { EarlyReply } from "@/lib/client/early";
import { soundsFinished } from "@/lib/client/endpoint";
import { Player } from "@/lib/client/player";
import { startRecording, type Recording } from "@/lib/client/recorder";
import { formatRupees } from "@/lib/engine/numbers";
import { BUYER_NAME, GOODS, tally, type GoodId, type SaleView, type SellerClaim } from "@/lib/engine/seller";
import { Keeper } from "./Keeper";
import { LangProvider, useLang } from "./lang";
import { LanguagePicker } from "./LanguagePicker";
import { Bubble, Frame, SendIcon } from "./ui";

interface Reply { heard: boolean; token: string; speech: string; reply: string; view: SaleView; transcript?: string; claimed?: SellerClaim | null; /** She did not catch the price and asks again. */ asks?: boolean }
type Phase = "ready" | "listening" | "thinking" | "speaking";
interface Line { who: "seller" | "buyer"; text: string; claim?: SellerClaim | null }
const GOOD_NAMES: Record<GoodId, string> = { saree: "Silk saree", mixer: "Mixer grinder", headphones: "Wireless headphones" };
const PHASE_TEXT: Record<Phase, string> = { ready: "Tap and talk", listening: "Listening… tap when done", thinking: "Thinking…", speaking: "Speaking… tap to interrupt" };

export const Sell = () => <LangProvider><Game /></LangProvider>;

function Game() {
  const { lang, t } = useLang();
  const [good, setGood] = useState<GoodId>("saree");
  const [view, setView] = useState<SaleView | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [done, setDone] = useState(false);
  const token = useRef("");
  const player = useRef<Player | null>(null);
  const recording = useRef<Recording | null>(null);
  const early = useRef<EarlyReply<Reply> | null>(null);
  const opening = useRef(false);
  const alive = useRef(true);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; recording.current?.cancel(); early.current?.resume(); player.current?.stop(); };
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines, error]);

  const speak = (ticket: string) => void player.current?.play(ticket, {
    start: () => { if (alive.current) setPhase("speaking"); },
    end: (ok) => { if (!alive.current) return; setPhase("ready"); if (!ok) setError("no_voice"); },
  });

  async function start() {
    if (phase === "thinking") return;
    player.current ??= new Player();
    player.current.unlock();
    setPhase("thinking");
    setError(null);
    try {
      const r = await post<Reply>("/api/sell", () => { const f = new FormData(); f.set("setup", JSON.stringify({ good, lang })); return f; });
      if (!alive.current) return;
      token.current = r.token;
      setView(r.view);
      setLines([{ who: "buyer", text: r.reply }]);
      setDone(false);
      setPhase("ready");
      speak(r.speech);
    } catch (e) { if (alive.current) { setError(codeOf(e)); setPhase("ready"); } }
  }

  type Part = { audio: Blob } | { text: string };
  const ask = (part: Part, signal?: AbortSignal) => post<Reply>("/api/sell", () => {
    const f = new FormData();
    f.set("token", token.current);
    if ("audio" in part) f.set("audio", part.audio, "turn"); else f.set("text", part.text);
    return f;
  }, signal);

  async function send(part: Part): Promise<boolean> {
    if ("text" in part) { early.current?.resume(); player.current?.stop(); }
    setPhase("thinking");
    setError(null);
    try {
      let r = await early.current?.take();
      if (!r?.heard) r = await ask(part);
      if (!alive.current) return true;
      if (!r.heard) throw "silence";
      token.current = r.token;
      setView(r.view);
      setLines((l) => [...l, { who: "seller", text: r.transcript!, claim: r.claimed }, { who: "buyer", text: r.reply }]);
      setPhase("ready");
      speak(r.speech);
      return true;
    } catch (e) {
      if (alive.current) { setError(codeOf(e)); setPhase("ready"); }
      return false;
    }
  }

  async function finish() {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    const { audio, spoke } = await rec.stop();
    if (!alive.current) return;
    if (spoke) return void send({ audio });
    early.current?.resume();
    setPhase("ready");
    setError("silence");
  }
  async function mic() {
    if (phase === "listening") return finish();
    if (phase === "thinking" || opening.current) return;
    opening.current = true;
    player.current?.stop();
    setError(null);
    warmUp();
    try {
      early.current = new EarlyReply<Reply>(
        (audio, signal) => ask({ audio }, signal),
        (r) => { if (r.heard) player.current?.prepare(r.speech); },
        (r) => soundsFinished({ heard: r.heard, transcript: r.transcript ?? "", action: r.asks ? "clarify" : "", debug: { intent: "offer" } }),
      );
      const rec = await startRecording(() => void finish(), early.current);
      if (!alive.current || !opening.current) return rec.cancel();
      recording.current = rec;
      setPhase("listening");
    } catch (e) {
      if (!opening.current) return;
      setPhase("ready");
      setError(typeof e === "string" ? e : "unsupported");
    } finally { opening.current = false; }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || phase === "thinking") return;
    // Typing takes over from the mic, even while the browser is still asking for permission.
    opening.current = false;
    recording.current?.cancel();
    recording.current = null;
    setDraft("");
    if (!(await send({ text }))) setDraft(text);
  }

  if (!view) {
    return (
      <Frame scroll>
        <div className="flex flex-1 flex-col gap-5 px-5 pt-4 pb-8">
          <div className="text-center">
            <h1 className="font-display text-[2rem] leading-tight font-medium text-balance">{t("You be the shopkeeper")}</h1>
            <p className="mt-1.5 text-ink/80">{t("Say “final price” in your own voice. Can you fool the AI buyer?")}</p>
          </div>
          <div className="flex items-end gap-4 stage -mx-5 px-5 pt-3">
            <div className="h-28 shrink-0"><Keeper id="buyer" mood="idle" /></div>
            <ol className="list-decimal space-y-1 pb-3 pl-4 text-sm">
              <li>{t("You get a secret lowest price.")}</li>
              <li>{t("Sell for more than that. Bluff if you like.")}</li>
              <li>{t("When you say “final”, the AI guesses if you mean it.")}</li>
            </ol>
          </div>
          <fieldset>
            <legend className="mb-2 font-semibold">{t("What are you selling?")}</legend>
            <div className="grid gap-2">
              {(Object.keys(GOODS) as GoodId[]).map((id) => (
                <label key={id} className={`flex cursor-pointer justify-between rounded-2xl border bg-white px-4 py-2.5 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-navy ${good === id ? "border-navy ring-1 ring-navy" : "border-ink/15"}`}>
                  <input type="radio" name="good" className="sr-only" checked={good === id} onChange={() => setGood(id)} />
                  <span>{t(GOOD_NAMES[id])}</span><span className="font-display font-medium">{formatRupees(GOODS[id].asking)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <LanguagePicker />
          <button onClick={() => void start()} disabled={phase === "thinking"} className="btn py-4 text-xl">{phase === "thinking" ? t("Opening the shop…") : t("Open my shop")}</button>
          {error && <p role="alert" className="text-center text-clay">{t(errorText(error))}</p>}
          <p className="text-center text-xs text-ink/75">{t("Your voice is sent to Sarvam AI for processing. This app does not store it. The buyer is an AI with an AI voice.")}</p>
          <Link href="/" className="text-center text-sm font-semibold underline">{t("Back")}</Link>
        </div>
      </Frame>
    );
  }
  if (done) return <SaleResult view={view} starting={phase === "thinking"} error={error} onAgain={() => void start()} onChange={() => { player.current?.stop(); setPhase("ready"); setError(null); setView(null); }} />;

  const over = view.status !== "open";
  return (
    <Frame>
      <section className="stage flex items-end justify-between gap-3 px-5 pt-3">
        <div className="relative h-28 shrink-0">
          <Keeper id="buyer" mood={phase === "ready" ? "idle" : phase} />
          <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border border-ink/25 bg-white px-2 py-0.5 text-xs font-semibold whitespace-nowrap">{t("AI voice")}</span>
        </div>
        <div className="tag mb-3 px-5 py-2.5 text-right" aria-live="polite">
          <p className="text-xs font-semibold">{t(GOOD_NAMES[view.good])}</p>
          <p className="font-display text-4xl leading-none font-medium">{formatRupees(view.price)}</p>
          <p className="mt-1 text-xs">{t("your price now")}</p>
        </div>
      </section>
      <section className="counter grid grid-cols-2 gap-5 px-5 py-2.5 text-sm">
        <div><p className="font-semibold">{t("Your secret lowest price")}</p><p className="font-display text-2xl font-medium text-saffron">{formatRupees(view.floor)}</p></div>
        <div className="text-right"><p className="font-semibold">{t("Buyer offers")}</p><p className="font-display text-2xl font-medium">{formatRupees(view.offer)}</p></div>
      </section>
      <section className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-3" aria-label="Conversation" aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className="space-y-1.5">
            <Bubble who={l.who === "seller" ? "buyer" : "shopkeeper"} name={BUYER_NAME}>{l.text}</Bubble>
            {l.claim && l.claim.guess !== null && (
              <p className="ml-auto w-fit rounded-lg bg-saffron px-3 py-1 text-sm font-semibold">
                {l.claim.guess >= 0.5 ? t("AI thinks it is a bluff: {n}%", { n: Math.round(l.claim.guess * 100) }) : t("AI believes you: {n}%", { n: Math.round((1 - l.claim.guess) * 100) })}
              </p>
            )}
          </div>
        ))}
        {error && <p role="alert" className="rounded-lg bg-clay/10 px-4 py-2 text-sm text-clay">{t(errorText(error))}</p>}
        <div ref={end} />
      </section>
      <footer className="border-t border-ink/10 bg-paper px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {over ? (
          <div className="py-2 text-center">
            <p className="font-display text-2xl font-medium">{view.finalPrice !== null ? t("Sold at {price}", { price: formatRupees(view.finalPrice) }) : t("The buyer left")}</p>
            <button onClick={() => { player.current?.stop(); setPhase("ready"); setError(null); setDone(true); }} className="btn mt-2 w-full py-3 text-lg">{t("Did I fool the AI?")}</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <span className="text-sm font-semibold">{t("Round {n}/{all}", { n: Math.min(view.round + 1, view.maxRounds), all: view.maxRounds })}</span>
              <button onClick={() => void mic()} disabled={phase === "thinking"} aria-label={t(PHASE_TEXT[phase])} className={`mic ${phase === "listening" ? "mic-live" : ""}`}>
                <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  {phase === "listening" ? <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" /> : (<><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>)}
                </svg>
              </button>
              <button onClick={() => { early.current?.resume(); player.current?.stop(); recording.current?.cancel(); recording.current = null; setPhase("ready"); setView(null); }} disabled={phase === "thinking"} className="justify-self-end px-1 py-2 text-right text-sm leading-tight font-semibold underline">{t("Close my shop")}</button>
            </div>
            <p className="mt-1.5 text-center text-sm font-semibold" role="status">{t(PHASE_TEXT[phase])}</p>
            <form onSubmit={submit} className="mt-1.5 flex gap-2">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} aria-label={t("Or type your line")} placeholder={t("Or type your line")} className="field mt-0 min-w-0 flex-1" />
              <button disabled={!draft.trim() || phase === "thinking"} aria-label={t("Say")} className="btn px-4"><SendIcon /></button>
            </form>
          </>
        )}
      </footer>
    </Frame>
  );
}

function SaleResult({ view, starting, error, onAgain, onChange }: { view: SaleView; starting: boolean; error: string | null; onAgain: () => void; onChange: () => void }) {
  const { t } = useLang();
  const [sent, setSent] = useState(false);
  const n = tally(view.claims);
  const gain = view.finalPrice === null ? null : view.finalPrice - view.floor;
  const title = n.bluffs === 0 ? t("No bluffs this time") : n.fooled > 0 ? t("You fooled the AI!") : t("The AI caught you!");
  async function share() {
    const text = `${n.bluffs === 0 ? t("Can you fool this AI buyer?") : t("I tried to fool an AI buyer. Bluffs it believed: {n}/{all}. Can you do better?", { n: n.fooled, all: n.bluffs })} ${location.origin}/sell`;
    if (matchMedia("(pointer: coarse)").matches && "share" in navigator) {
      try { await navigator.share({ text }); return; } catch (e) { if ((e as DOMException).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); setSent(true); } catch { /* No clipboard: nothing was copied, so say nothing. */ }
  }
  return (
    <Frame scroll>
      <div className="flex flex-1 flex-col gap-4 px-5 pt-5 pb-8">
        <h1 className="text-center font-display text-[2rem] leading-tight font-medium text-balance">{title}</h1>
        {n.bluffs > 0 && <p className="-mt-3 text-center text-lg font-semibold">{t("Bluffs the AI believed: {n}/{all}", { n: n.fooled, all: n.bluffs })}</p>}
        <div className="tag px-7 py-3">
          <p className="font-display text-2xl font-medium">{view.finalPrice === null ? t("No deal") : t("Sold at {price}", { price: formatRupees(view.finalPrice) })}</p>
          {gain !== null && <p className="font-semibold">{gain >= 0 ? t("{amount} above your lowest price", { amount: formatRupees(gain) }) : t("{amount} below your lowest price", { amount: formatRupees(-gain) })}</p>}
          <p>{t("The buyer could pay up to {price}.", { price: formatRupees(view.budget ?? 0) })}</p>
        </div>
        <section className="rounded-2xl counter px-5 py-4 text-white">
          <h2 className="font-display text-xl font-medium">{t("When you said “final”")}</h2>
          {view.claims.length === 0 ? <p className="mt-1">{t("Say “final price” next time and see if the AI believes you.")}</p> : (
            <ul className="mt-2 space-y-1.5">
              {view.claims.map((c, i) => (
                <li key={i} className="rounded-lg bg-white/10 px-3 py-1.5">
                  <span className="flex justify-between gap-3"><b>{formatRupees(c.price)}</b><b className={c.bluff ? "text-saffron" : ""}>{c.bluff ? t("It was a bluff.") : t("It was the truth.")}</b></span>
                  <span className="text-sm">{c.guess === null ? t("The AI could not judge this one.") : c.guess >= 0.5 ? t("AI thinks it is a bluff: {n}%", { n: Math.round(c.guess * 100) }) : t("AI believes you: {n}%", { n: Math.round((1 - c.guess) * 100) })}</span>
                </li>
              ))}
            </ul>
          )}
          {n.doubted > 0 && <p className="mt-2 text-sm">{t("Times you told the truth and the AI did not believe you: {n}", { n: n.doubted })}</p>}
        </section>
        <p>{t("Now you know how easy it is to say “final” when it is not. Remember that when you buy.")}</p>
        <button onClick={onAgain} disabled={starting} className="btn py-3.5 text-lg">{starting ? t("Opening the shop…") : t("Try again")}</button>
        {error && <p role="alert" className="text-center text-clay">{t(errorText(error))}</p>}
        <button onClick={() => void share()} className="btn-2 py-3 text-lg">{t("Challenge a friend")}</button>
        {sent && <p role="status" className="text-center text-sm">{t("Message copied. Paste it to a friend.")}</p>}
        <button onClick={onChange} className="font-semibold underline">{t("Sell something else")}</button>
        <Link href="/" className="text-center font-semibold underline">{t("Practise as a buyer")}</Link>
        <p className="text-sm text-ink/75">{t("The AI reads your words, not your voice. It can make mistakes.")}</p>
      </div>
    </Frame>
  );
}
