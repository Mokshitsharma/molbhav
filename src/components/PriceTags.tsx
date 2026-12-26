import { formatRupees } from "@/lib/engine/numbers";
import data from "./demo.json";
import { useLang } from "./lang";

/** The recorded run as three tags on a string: what she asked, what she called final, and what was true. */
export function PriceTags({ onPlay }: { onPlay: () => void }) {
  const { t } = useLang();
  const { askingPrice, finalPrice, claims } = data.card;
  const tags = [
    { price: askingPrice, top: t("First price"), note: null, bluff: true },
    ...claims.map((c) => ({ price: c.price, top: t("“Final price”"), note: c.bluff ? t("Bluff") : t("True"), bluff: c.bluff })),
  ];
  return (
    <button type="button" onClick={onPlay} className="group mx-auto block w-full max-w-lg text-center">
      <span className="line relative flex items-start justify-center gap-2 px-1 sm:gap-4">
        {tags.map((g, i) => (
          <span key={i} className={`hang hang-${i} relative flex min-w-0 flex-1 flex-col items-center px-1.5 pt-7 pb-3 sm:pt-8 sm:pb-4 ${g.bluff ? "" : "hang-true"}`}>
            <span className="text-xs leading-tight font-semibold sm:text-sm">{g.top}</span>
            <span className={`font-display text-2xl leading-tight sm:text-4xl ${g.bluff ? "struck" : ""}`}>{formatRupees(g.price)}</span>
            {g.note && <span className={`mt-1 text-xs leading-tight font-bold sm:text-sm ${g.bluff ? "text-clay" : ""}`}>{g.note}</span>}
          </span>
        ))}
      </span>
      <span className="mt-3 block px-3 leading-snug font-semibold">{t("{amount} less after bargaining", { amount: formatRupees(askingPrice - finalPrice) })}. <span className="underline underline-offset-4">{t("Listen to this practice bargain")}</span></span>
    </button>
  );
}
