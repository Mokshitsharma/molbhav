export interface TurnLog { stt: number | null; intent: number | null; engine: number | null; phrase: number | null; firstAudio: number | null; note: string }

/** Nearest-rank percentile. */
const pick = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(xs.length * p) - 1)];
const cell = (n: number | null) => (n === null ? "–" : n);

export function Latency({ log, prism }: { log: TurnLog[]; prism: number | null }) {
  if (!log.length) return null;
  const first = log.map((t) => t.firstAudio).filter((x): x is number => x !== null);
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer text-ink/75">Measured latency (ms)</summary>
      <div className="mt-2 max-h-36 overflow-auto">
        <table className="w-full text-right tabular-nums">
          <thead><tr>{["Turn", "Saaras", "Intent", "Engine", "Phrase", "First audio"].map((h) => <th key={h} className="font-semibold">{h}</th>)}</tr></thead>
          <tbody>{log.map((t, i) => <tr key={i}><td>{i + 1}</td><td>{cell(t.stt)}</td><td>{cell(t.intent)}</td><td>{cell(t.engine)}</td><td>{cell(t.phrase)}</td><td>{cell(t.firstAudio)}</td></tr>)}</tbody>
        </table>
        <p className="mt-1">{first.length ? `End of your turn to first audio: p50 ${pick(first, 0.5)}, p95 ${pick(first, 0.95)} (${first.length} turns)` : "No audio measured yet."}</p>
        <p className="mt-1">Prism, run in parallel: {cell(prism)}. Last turn: {log[log.length - 1].note}</p>
      </div>
    </details>
  );
}
