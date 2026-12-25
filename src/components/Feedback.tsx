"use client";

import Link from "next/link";
import { useState } from "react";
import { post } from "@/lib/client/api";
import { LangProvider, useLang } from "./lang";
import { Frame } from "./ui";

/** Set at build time, so nobody is asked for feedback that has nowhere to go. */
export const FEEDBACK_ON = process.env.NEXT_PUBLIC_FEEDBACK === "1";

export function FeedbackForm() {
  const { t } = useLang();
  const [rating, setRating] = useState<number | null>(null);
  const [liked, setLiked] = useState("");
  const [improve, setImprove] = useState("");
  const [state, setState] = useState<"open" | "sending" | "sent" | "failed">("open");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (rating === null || state === "sending") return;
    setState("sending");
    try {
      // No second try: it could count one answer twice.
      await post("/api/feedback", () => JSON.stringify({ rating, liked, improve }), undefined, false);
      setState("sent");
    } catch { setState("failed"); }
  }
  if (state === "sent") return <p role="status" className="rounded-xl bg-teal px-5 py-4 text-center font-semibold text-white">{t("Thank you. Your feedback was sent.")}</p>;
  return (
    <form onSubmit={send} className="flex flex-col gap-4">
      <fieldset>
        <legend className="font-semibold">{t("How useful is this app to you?")}</legend>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <label key={n} className={`cursor-pointer rounded-lg border-2 py-2.5 text-center font-display text-lg font-bold has-focus-visible:outline-3 has-focus-visible:outline-teal ${rating === n ? "border-chilli bg-chilli text-white" : "border-ink/30 bg-white"}`}>
              <input type="radio" name="rating" className="sr-only" checked={rating === n} onChange={() => setRating(n)} />{n}
            </label>
          ))}
        </div>
        <p className="mt-1 flex justify-between text-sm"><span>{t("Not useful")}</span><span>{t("Very useful")}</span></p>
      </fieldset>
      <label className="font-semibold">{t("What did you like?")}<textarea className="field" rows={2} maxLength={500} value={liked} onChange={(e) => setLiked(e.target.value)} /></label>
      <label className="font-semibold">{t("What should we fix or add?")}<textarea className="field" rows={3} maxLength={500} value={improve} onChange={(e) => setImprove(e.target.value)} /></label>
      <button disabled={rating === null || state === "sending"} className="btn py-3 text-lg">{state === "sending" ? t("Sending…") : t("Send feedback")}</button>
      {state === "failed" && <p role="alert" className="text-center text-chilli">{t("Your feedback was not sent. Please try again in a minute.")}</p>}
      <p className="text-sm text-ink/75">{t("Your answers are saved in a Google Form that only the maker of this app reads. Please leave out names and phone numbers.")}</p>
    </form>
  );
}

function Screen() {
  const { t } = useLang();
  return (
    <Frame scroll>
      <div className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
        <h1 className="font-display text-3xl leading-tight font-extrabold">{t("Tell us what you think")}</h1>
        <FeedbackForm />
        <Link href="/" className="self-start font-semibold underline">{t("Back")}</Link>
      </div>
    </Frame>
  );
}
export const Feedback = () => <LangProvider><Screen /></LangProvider>;
