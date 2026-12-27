export interface TurnLog { stt: number | null; intent: number | null; engine: number | null; phrase: number | null; firstSound: number | null; firstAudio: number | null; note: string; intentBy: string; replyBy: string; rejected: string | null }

/** Nearest-rank percentile. */
const pick = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(xs.length * p) - 1)];
const cell = (n: number | null) => (n === null ? "–" : n);

export function Latency({ log, prism }: { log: TurnLog[]; prism: number | null }) {
  if (!log.length) return null;
  const line = (name: string, xs: (number | null)[]) => {
    const seen = xs.filter((x): x is number => x !== null);
    return seen.length ? `${name}: p50 ${pick(seen, 0.5)}, p95 ${pick(seen, 0.95)} (${seen.length} turns)` : `${name}: not measured yet`;
  };
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-ink/75">Measured latency (ms)</summary>
      <div className="mt-2 max-h-36 overflow-auto">
        <table className="w-full text-right tabular-nums">
          <thead><tr>{["Turn", "Saaras", "Intent", "Engine", "Phrase", "First sound", "Reply"].map((h) => <th key={h} className="font-semibold">{h}</th>)}</tr></thead>
          <tbody>{log.map((t, i) => <tr key={i}><td>{i + 1}</td><td>{cell(t.stt)}</td><td>{cell(t.intent)}</td><td>{cell(t.engine)}</td><td>{cell(t.phrase)}</td><td>{cell(t.firstSound)}</td><td>{cell(t.firstAudio)}</td></tr>)}</tbody>
        </table>
        <p className="mt-1">From your last word, including the pause that ends your turn.</p>
        <p>{line("First sound", log.map((t) => t.firstSound))}</p>
        <p>{line("Shopkeeper's reply", log.map((t) => t.firstAudio))}</p>
        <p className="mt-1">Prism, run in parallel: {cell(prism)}. Last turn: {log[log.length - 1].note}</p>
      </div>
    </details>
  );
}
