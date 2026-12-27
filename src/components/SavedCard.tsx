"use client";

import { useSyncExternalStore } from "react";
import { setGoal, useHistory } from "@/lib/client/history";
import { formatRupees } from "@/lib/engine/numbers";
import { totalSaved } from "@/lib/engine/progress";
import { GoalBar } from "./GoalBar";
import { useLang } from "./lang";
import { IDEAS } from "./Savings";

/** In December the resolution is for the year that is about to start. */
export function resolutionYear(now: number) {
  const d = new Date(now);
  return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0);
}

const never = () => () => {};
const yearNow = () => resolutionYear(Date.now());
/** The page is built once, so the visitor's browser puts the right year in. */
const yearBuilt = () => 2027;

/** The New Year goal on the first page. Only purchases the user reports count, never practice. */
export function SavedCard({ onOpen }: { onOpen: () => void }) {
  const { t } = useLang();
  const { goal, real } = useHistory();
  const year = useSyncExternalStore(never, yearNow, yearBuilt);
  return (
    <section className="mx-auto mt-10 max-w-4xl px-3 sm:mt-14 sm:px-8">
      <div className="grid items-center gap-x-10 gap-y-5 rounded-3xl bg-[#ffe3c9] p-6 shadow-soft sm:p-8 md:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl leading-tight font-normal sm:text-4xl">{goal ? t("My {year} savings goal", { year: goal.year }) : t("In {year}, stop overpaying", { year })}</h2>
          <p className="mt-2 text-ink/80">{t("Track what you really save, and see which tricks you fall for")}</p>
        </div>
        <div className="rounded-2xl bg-white p-5">
          {goal ? <GoalBar /> : <><p className="text-sm font-semibold">{t("Saved on real purchases")}</p><p className="font-display text-5xl leading-tight">{formatRupees(totalSaved(real))}</p></>}
          {goal ? <button type="button" onClick={onOpen} className="btn mt-3 w-full py-3">{t("Add purchase")}</button> : (
            <>
              <p id="pick-goal" className="mt-3 border-t border-ink/10 pt-3 font-semibold">{t("Set a New Year savings goal")}</p>
              <div role="group" aria-labelledby="pick-goal" className="mt-2 grid grid-cols-3 gap-2">
                {IDEAS.map((n) => <button type="button" key={n} onClick={() => setGoal(n)} className="btn min-w-0 px-1 py-2.5">{formatRupees(n)}</button>)}
              </div>
              <button type="button" onClick={onOpen} className="mt-3 text-sm font-semibold underline underline-offset-4">{t("Or your own amount")}</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
