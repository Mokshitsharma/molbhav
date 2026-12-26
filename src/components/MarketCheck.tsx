"use client";

import { useEffect, useRef, useState } from "react";
import { codeOf, errorText, post } from "@/lib/client/api";
import type { Offer } from "@/lib/engine/market";
import { formatRupees } from "@/lib/engine/numbers";
import { useLang } from "./lang";

/** A Sarvam agent looks up today's online prices. The buyer picks the target; nothing is filled in alone. */
export function MarketCheck({ item, quoted, target, onPick }: { item: string; quoted: number; target: number; onPick: (price: number) => void }) {
  const { t } = useLang();
  const [phase, setPhase] = useState<"idle" | "busy">("idle");
  const [found, setFound] = useState<{ item: string; offers: Offer[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef<AbortController | null>(null);
  useEffect(() => () => asked.current?.abort(), []);
  const name = item.trim();

  async function look() {
    const mine = (asked.current = new AbortController());
    setPhase("busy");
    setError(null);
    setFound(null);
    try {
      const { offers } = await post<{ offers: Offer[] }>("/api/market", () => JSON.stringify({ item: name }), mine.signal, false);
      if (!mine.signal.aborted) setFound({ item: name, offers });
    } catch (e) {
      if (!mine.signal.aborted) setError(codeOf(e));
    } finally {
      if (!mine.signal.aborted) setPhase("idle");
    }
  }

  // Prices of another item would mislead.
  const shown = found?.item === name ? found.offers : null;
  return (
    <div className="text-left">
      {!shown?.length && (
        <button type="button" onClick={look} disabled={!name || phase === "busy"} className="font-semibold text-indigo underline underline-offset-4 disabled:opacity-60">
          {phase === "busy" ? t("Searching online shops…") : t("Check the price online")}
        </button>
      )}
      <div role="status">
        {shown?.length === 0 && <p className="mt-1 text-sm text-ink/80">{t("No clear online price for this item. Ask in another shop before you bargain.")}</p>}
        {Boolean(shown?.length) && (
          <>
            <p className="font-semibold">{t("Online today")}</p>
            <ul className="mt-1 divide-y divide-ink/10 rounded-xl border border-ink/15 bg-white">
              {shown!.map((o) => (
                <li key={o.url} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                  <a href={o.url} target="_blank" rel="noopener noreferrer nofollow" className="min-w-0 basis-full text-sm leading-snug">
                    <span className="block truncate font-semibold underline">{o.shop}</span>
                    <span className="block truncate text-ink/75">{o.product}</span>
                  </a>
                  <b className="flex-1 text-lg">{formatRupees(o.price)}</b>
                  {o.price < quoted && (
                    <button type="button" onClick={() => onPick(o.price)} aria-pressed={o.price === target} aria-label={t("Use {price} as my target", { price: formatRupees(o.price) })} className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-sm font-semibold ${o.price === target ? "border-navy bg-navy text-white" : "border-navy/40 text-navy"}`}>
                      {t("Use as target")}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {shown!.every((o) => o.price >= quoted) && <p className="mt-1 text-sm font-semibold">{t("The shopkeeper's price is not above these prices. It may already be fair.")}</p>}
            <p className="mt-1 text-xs leading-snug text-ink/75">{t("Found by an AI search agent. Open the link to check the exact model and the delivery cost.")}</p>
          </>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-sm text-clay">{t(errorText(error))}</p>}
    </div>
  );
}
