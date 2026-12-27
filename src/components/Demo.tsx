"use client";

import { useEffect, useRef, useState } from "react";
import { dealFace } from "@/lib/client/face";
import { formatRupees } from "@/lib/engine/numbers";
import type { Scorecard } from "@/lib/engine/score";
import data from "./demo.json";
import { Keeper } from "./Keeper";
import { Card } from "./Result";
import { Bubble, Frame } from "./ui";

interface Step { who: "buyer" | "shopkeeper"; text: string; audio: string; price?: number; patience?: number; bluff?: number | null; final?: boolean }
const STEPS = data.steps as Step[];

export function Demo({ onStart, onBack }: { onStart: () => void; onBack: () => void }) {
  const [at, setAt] = useState(-1);
  const audio = useRef<HTMLAudioElement | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  useEffect(() => () => {
    run.current++;
    audio.current?.pause();
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [at]);

  function play(i: number) {
    const mine = ++run.current;
    const live = () => mine === run.current;
    setAt(i);
    if (i >= STEPS.length) return;
    const el = (audio.current ??= new Audio());
    el.src = `/demo/${STEPS[i].audio}`;
    el.onended = () => live() && play(i + 1);
    // Without sound, keep going at reading speed.
    const skip = () => setTimeout(() => live() && play(i + 1), 2500);
    el.onerror = skip;
    void el.play().catch((e) => { if (e?.name === "NotAllowedError") skip(); });
  }

  const label = <p className="bg-saffron px-5 py-1.5 text-center text-sm font-semibold">Recorded demo, not live. A real run from {data.recordedAt.slice(0, 10)}. Both voices are AI-generated.</p>;
  if (at >= STEPS.length) {
    return (
      <Frame scroll>{label}
        <Card card={data.card as Scorecard} item={data.item} keeper="friendly" earlier={[]}>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={onStart} className="btn py-3 text-lg">Bargain now</button>
            <button onClick={() => play(0)} className="btn-2 py-3 text-lg">Play again</button>
          </div>
        </Card>
      </Frame>
    );
  }
  const shown = STEPS.slice(0, at + 1);
  const seller = shown.filter((s) => s.who === "shopkeeper").at(-1) ?? STEPS[0];
  const before = shown.filter((s) => s.who === "shopkeeper").at(-2);
  const face = dealFace({ status: "open", final: seller.final, dropped: (seller.price ?? 0) < (before?.price ?? 0) });
  const p = seller.bluff ?? null;
  return (
    <Frame>{label}
      <section className="stage flex items-end justify-between gap-3 px-5 pt-3">
        <div className="h-28"><Keeper id="friendly" mood={at < 0 ? "idle" : STEPS[at].who === "shopkeeper" ? "speaking" : "listening"} face={face} /></div>
        <div className="tag mb-3 px-5 py-2.5 text-right"><p className="text-xs font-semibold">{data.item}</p><p className="font-display text-4xl leading-none font-medium">{formatRupees(seller.price ?? 0)}</p></div>
      </section>
      <p className="counter flex justify-between px-5 py-2 text-sm font-semibold"><span>Patience {seller.patience} of {data.maxPatience}</span><span>{p === null ? "Bluff meter" : `Bluff? ${Math.round(p * 100)}% (estimate)`}</span></p>
      <section className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-3">
        {shown.map((s, i) => <Bubble key={i} who={s.who} name="Sunita didi">{s.text}{s.final && <span className="mt-1 block text-xs font-semibold text-clay">Said &ldquo;final&rdquo;. Real or bluff?</span>}</Bubble>)}
        <div ref={end} />
      </section>
      <footer className="grid grid-cols-2 gap-3 border-t border-ink/10 px-5 py-4">
        {at < 0 ? <button onClick={() => play(0)} className="btn py-3 text-lg">Play</button> : <button onClick={() => { audio.current?.pause(); play(STEPS.length); }} className="btn py-3 text-lg">Skip to result</button>}
        <button onClick={onBack} className="btn-2 py-3 text-lg">Back</button>
      </footer>
    </Frame>
  );
}
