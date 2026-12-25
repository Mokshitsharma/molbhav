"use client";

import Link from "next/link";
import { useState } from "react";
import { formatRupees } from "@/lib/engine/numbers";
import tricks from "./tricks.json";
import { Frame } from "./ui";

/** Lines drafted in Sarvam Cowork, then edited. The only price is the one the visitor types. */
export function Tricks() {
  const [pick, setPick] = useState(0);
  const [offer, setOffer] = useState("");
  const price = Number(offer) > 0 ? formatRupees(Number(offer)) : "₹___";
  return (
    <Frame scroll>
      <div className="flex flex-1 flex-col gap-4 px-5 pt-5 pb-8">
        <div>
          <h1 className="font-display text-3xl leading-tight font-medium">8 shopkeeper tricks, and what to say</h1>
          <p className="mt-2 text-ink/80">Sometimes the shopkeeper means it. A polite reply is fair either way.</p>
        </div>
        <label className="tag px-7 py-3 text-sm font-semibold">
          Type what you can pay, and we put it in every reply
          <input className="field" inputMode="numeric" placeholder="₹" value={offer} onChange={(e) => setOffer(e.target.value.replace(/\D/g, "").slice(0, 8))} />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tricks">
          {tricks.map((t, i) => (
            <button key={t.name} onClick={() => setPick(i)} aria-pressed={pick === i} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${pick === i ? "border-navy bg-navy text-white" : "border-ink/30 bg-white"}`}>{t.name}</button>
          ))}
        </div>
        <ul className="space-y-3">
          {tricks[pick]!.rows.map((r) => (
            <li key={r.where} className="rounded-2xl bg-white px-4 py-3 border border-ink/10">
              <h2 className="text-sm font-semibold text-ink/75">{r.where}</h2>
              <p className="mt-1" lang="hi">&ldquo;{r.they}&rdquo;</p>
              <p className="text-sm text-ink/75">{r.theyEn}</p>
              <div className="mt-2 rounded-lg bg-navy px-3 py-2 text-white">
                <p className="text-sm font-semibold text-saffron">You say</p>
                <p className="text-lg leading-snug font-semibold" lang="hi">&ldquo;{r.you.replace("{offer}", price)}&rdquo;</p>
                <p className="text-sm">{r.youEn.replace("{offer}", price)}</p>
              </div>
              <p className="mt-2 text-sm"><b>Why it works on us:</b> {r.why}</p>
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink/75">A woman would say &ldquo;सकती हूँ&rdquo; and &ldquo;दूँगी&rdquo; in place of &ldquo;सकता हूँ&rdquo; and &ldquo;दूँगा&rdquo;. These lines were drafted with Sarvam Cowork and edited by us. They are examples, not quotes from real shops.</p>
        <Link href="/" className="btn py-3.5 text-center text-lg">Practise against a bluffing shopkeeper</Link>
      </div>
    </Frame>
  );
}
