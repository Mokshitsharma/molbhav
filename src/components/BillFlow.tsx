"use client";

import { useEffect, useRef, useState } from "react";
import { codeOf, errorText, post } from "@/lib/client/api";
import { prepareBill } from "@/lib/client/image";
import { billName, billTips, quoted, threeLines, withoutAddOns, type Bill } from "@/lib/engine/bill";
import { formatRupees } from "@/lib/engine/numbers";
import { useLang } from "./lang";
import { Frame } from "./ui";

export interface FromBill { item: string; askingPrice: number; targetPrice: number }
type Status = { state: "running" } | { state: "done"; bill: Bill };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const digits = (v: string) => Number(v.replace(/\D/g, "").slice(0, 8));

export function BillFlow({ onPractice, onShop, onBack }: { onPractice: (q: FromBill) => void; onShop: (q: FromBill) => void; onBack: () => void }) {
  const { t: tr } = useLang();
  const [bill, setBill] = useState<Bill | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState("");
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  async function read(get: () => Promise<Blob>) {
    setError(null);
    setReading(true);
    try {
      const file = await prepareBill(await get());
      if (file.size > 4 * 1024 * 1024) throw "too_large";
      const { job } = await post<{ job: string }>("/api/bill", () => { const f = new FormData(); f.set("file", file); return f; }, undefined, false);
      const until = Date.now() + 75_000;
      while (live.current) {
        await wait(1500);
        const s = await post<Status>("/api/bill/status", () => JSON.stringify({ job }));
        if (!live.current) return;
        if (s.state === "done") return setBill(s.bill);
        if (Date.now() > until) throw "unreadable";
      }
    } catch (e) {
      if (live.current) setError(codeOf(e) === "too_large" ? "That file is over 4 MB. Try a photo or a shorter PDF." : errorText(codeOf(e)));
    } finally {
      if (live.current) setReading(false);
    }
  }

  if (!bill) {
    return (
      <Frame scroll>
        <div className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
          <h1 className="font-display text-3xl leading-tight font-extrabold">{tr("Check a bill or quote")}</h1>
          <p className="text-ink/80">{tr("Take a photo. We read the lines, check the adding up, and show what you can bargain on.")}</p>
          {reading ? (
            <div role="status" className="rounded-xl bg-white p-6 text-center"><p className="font-display text-xl font-bold">{tr("Reading your bill…")}</p><p className="mt-1 text-sm text-ink/75">{tr("Usually about 10 seconds.")}</p><div className="reading mt-4" /></div>
          ) : (
            <>
              <label className="btn cursor-pointer py-4 text-center text-xl has-focus-visible:outline-3 has-focus-visible:outline-teal">{tr("Choose a photo or PDF")}
                <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(async () => f); }} />
              </label>
              <button onClick={() => read(async () => (await fetch("/sample/bill.jpg")).blob())} className="flex items-center gap-4 rounded-xl border-2 border-ink/20 bg-white p-3 text-left">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/sample/bill.jpg" alt="" className="h-20 w-20 rounded object-cover object-top" />
                <span><b className="font-display text-lg">{tr("Try the sample quote")}</b><span className="block text-sm text-ink/75">{tr("A made-up shop, with one mistake in it.")}</span></span>
              </button>
            </>
          )}
          {error && <p role="alert" className="text-chilli">{tr(error)}</p>}
          <p className="text-xs text-ink/75">{tr("Your file is sent to Sarvam AI to be read. Sarvam's documentation lists an 8-day retention window for Document AI. This app does not keep the file. Cover phone numbers or addresses you don't want to share.")}</p>
          <button onClick={onBack} className="self-start font-semibold underline">{tr("Back")}</button>
        </div>
      </Frame>
    );
  }

  const q = quoted(bill);
  const t = digits(target);
  const ok = q >= 10 && t >= 1 && t < q;
  const plain = withoutAddOns(bill);
  const out = (): FromBill => ({ item: billName(bill), askingPrice: q, targetPrice: t });
  const setItem = (i: number, amount: number) => setBill({ ...bill, items: bill.items.map((x, k) => (k === i ? { ...x, amount, unitPrice: null } : x)) });
  const setCharge = (i: number, amount: number) => setBill({ ...bill, charges: bill.charges.map((x, k) => (k === i ? { ...x, amount } : x)) });
  return (
    <Frame scroll>
      <div className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
        <section>
          <h1 className="font-display text-2xl font-extrabold">{tr("Is this right?")}</h1>
          <p className="text-sm text-ink/75">{bill.seller ? `${bill.seller}. ` : ""}{tr("Fix any number we misread.")}</p>
          <div className="mt-2 divide-y divide-ink/15 rounded-xl bg-white px-4">
            {bill.items.map((x, i) => <Row key={`i${i}`} label={x.quantity > 1 ? `${x.name} × ${x.quantity}` : x.name} value={x.amount} onChange={(n) => setItem(i, n)} />)}
            {bill.charges.map((x, i) => <Row key={`c${i}`} label={x.label} value={x.amount} onChange={(n) => setCharge(i, n)} />)}
            {bill.taxes.map((x, i) => <Row key={`t${i}`} label={x.label} value={x.amount} onChange={(n) => setBill({ ...bill, taxes: bill.taxes.map((y, k) => (k === i ? { ...y, amount: n } : y)) })} />)}
            {bill.discount > 0 && <Row label={tr("Discount")} value={bill.discount} onChange={(n) => setBill({ ...bill, discount: n })} />}
            <Row label={tr("Total on the bill")} strong value={q} onChange={(n) => setBill({ ...bill, total: n })} />
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl font-extrabold">{tr("What you can bargain on")}</h2>
          <ul className="mt-2 space-y-2">
            {billTips(bill).map((tip, i) => (
              <li key={i} className={`rounded-xl px-4 py-3 ${tip.kind === "maths" ? "bg-chilli text-white" : "bg-white"}`}><b>{tr(tip.title, tip.values)}</b><span className="block text-sm opacity-90">{tr(tip.why, tip.values)}</span></li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl bg-teal px-5 py-4 text-white">
          <h2 className="font-display text-xl font-bold">{tr("Three things to say")}</h2>
          <ol className="mt-1 list-decimal space-y-1.5 pl-5">{threeLines(bill).map(({ line, values }, i) => <li key={i}>{tr(line, values)}</li>)}</ol>
        </section>

        <section>
          <label className="font-display text-xl font-bold">{tr("What do you want to pay? (₹)")}
            <input className="field text-lg" inputMode="numeric" value={target} placeholder={tr("Less than {amount}", { amount: q.toLocaleString("en-IN") })} onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 8))} />
          </label>
          {plain !== null && plain < q && <button onClick={() => setTarget(String(plain))} className="mt-2 text-left text-sm font-semibold underline">{tr("Use {amount}: this bill without its add-ons", { amount: formatRupees(plain) })}</button>}
          <p className="mt-1 text-xs text-ink/75">{tr("You choose the target. We don't know market prices.")}</p>
        </section>
        <button disabled={!ok} onClick={() => onPractice(out())} className="btn py-4 text-xl">{tr("Practise this bargain")}</button>
        <button disabled={!ok} onClick={() => onShop(out())} className="rounded-[10px] border-2 border-teal bg-white py-3 font-display text-lg font-bold text-teal">{tr("I'm at the shop now")}</button>
        <button onClick={() => setBill(null)} className="self-start font-semibold underline">{tr("Use another bill")}</button>
      </div>
    </Frame>
  );
}

function Row({ label, value, onChange, strong }: { label: string; value: number; onChange: (n: number) => void; strong?: boolean }) {
  return (
    <label className={`flex items-center justify-between gap-3 py-2 ${strong ? "font-bold" : ""}`}><span>{label}</span>
      <input inputMode="numeric" value={Math.round(value)} onChange={(e) => onChange(digits(e.target.value))} className="w-28 rounded border border-ink/25 px-2 py-1 text-right tabular-nums" />
    </label>
  );
}
