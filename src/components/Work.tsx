import { useLang } from "./lang";
import type { TurnLog } from "./Latency";

/** What each Sarvam product did in one deal, counted on the page while it ran. */
export interface DealWork { log: TurnLog[]; spoken: number; read: number }

const seconds = (xs: (number | null)[]) => {
  const seen = xs.filter((x): x is number => x !== null).sort((a, b) => a - b);
  return seen.length ? (seen[Math.floor((seen.length - 1) / 2)]! / 1000).toFixed(1) : null;
};

export function Work({ work }: { work: DealWork }) {
  const { t } = useLang();
  const { log } = work;
  const heard = log.filter((x) => x.stt !== null).length;
  const understood = log.filter((x) => x.intentBy === "model").length;
  const worded = log.filter((x) => x.replyBy === "model").length;
  const replaced = log.filter((x) => x.rejected && x.rejected !== "model_error").length;
  const wait = seconds(log.map((x) => x.firstAudio));
  const rows: [string, string][] = [];
  if (heard) rows.push(["Saaras", t("Heard you speak: {n}", { n: heard })]);
  if (understood) rows.push(["Sarvam 105B", `${t("Lines understood: {n}", { n: understood })}. ${t("Replies worded: {n}", { n: worded })}`]);
  if (work.read) rows.push(["Prism", t("Lines checked for pressure: {n}", { n: work.read })]);
  if (work.spoken) rows.push(["Bulbul", t("Lines spoken aloud: {n}", { n: work.spoken })]);
  if (!rows.length) return null;
  return (
    <section className="rounded-2xl border border-ink/10 bg-white px-5 py-4">
      <h2 className="font-display text-xl font-medium">{t("Who did what in this deal")}</h2>
      <dl className="mt-2 divide-y divide-ink/10">
        {rows.map(([who, what]) => <div key={who} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2"><dt className="font-semibold text-indigo">{who}</dt><dd className="text-right">{what}</dd></div>)}
        <div className="py-2">
          <dt className="font-semibold">{t("Our own code")}</dt>
          <dd>{t("Every price came from this code. The AI cannot change it.")}{replaced > 0 && <> {t("Replies that failed a check and were replaced: {n}", { n: replaced })}</>}</dd>
        </div>
      </dl>
      {wait && <p className="mt-1 text-sm text-ink/75">{t("Reply heard after your last word: about {s} s", { s: wait })}</p>}
    </section>
  );
}
