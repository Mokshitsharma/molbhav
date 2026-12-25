"use client";

import { useState } from "react";
import { useHistory } from "@/lib/client/history";
import { formatRupees } from "@/lib/engine/numbers";
import { goalProgress } from "@/lib/engine/progress";

/** Real, self-reported savings against this year's goal. Shows nothing until a goal is set. */
export function GoalBar() {
  const { goal, real } = useHistory();
  const [now] = useState(() => Date.now());
  if (!goal) return null;
  const p = goalProgress(goal, real, now);
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3"><span><b className="font-display text-2xl">{formatRupees(p.saved)}</b> of {formatRupees(goal.amount)}</span><b className="tabular-nums">{p.percent}%</b></p>
      <div role="meter" aria-label={`Savings goal for ${goal.year}`} aria-valuemin={0} aria-valuemax={goal.amount} aria-valuenow={Math.min(p.saved, goal.amount)} className="mt-1 h-3 overflow-hidden rounded-full bg-ink/15">
        <div className="h-full rounded-full bg-teal transition-[width] duration-700" style={{ width: `${p.percent}%` }} />
      </div>
      <p className="mt-1 text-sm">{p.left === 0 ? `You reached your ${goal.year} goal.` : p.over ? `${goal.year} is over. Set a new goal below.` : `About ${formatRupees(p.perMonth)} a month gets you there by the end of ${goal.year}.`}</p>
    </div>
  );
}
