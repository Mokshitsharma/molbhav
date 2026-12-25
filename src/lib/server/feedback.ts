import "server-only";

export interface Feedback { rating: number; liked: string; improve: string }
export interface FormTarget { action: string; rating: string; liked: string; improve: string }

/**
 * FEEDBACK_FORM is a Google Form's pre-filled link, made with any number as the rating and the
 * words LIKED and IMPROVE as the two text answers. It tells us which field is which.
 */
export function formTarget(link: string | undefined): FormTarget | null {
  if (!link || !URL.canParse(link)) return null;
  const url = new URL(link);
  if (url.origin !== "https://docs.google.com" || !/^\/forms\/d\/e\/[\w-]+\/viewform$/.test(url.pathname)) return null;
  const fields = [...url.searchParams].filter(([k]) => /^entry\.\d+$/.test(k));
  const named = (ok: (v: string) => boolean) => fields.find(([, v]) => ok(v.trim()))?.[0];
  const rating = named((v) => /^\d+$/.test(v)), liked = named((v) => v === "LIKED"), improve = named((v) => v === "IMPROVE");
  if (!rating || !liked || !improve) return null;
  return { action: `${url.origin}${url.pathname.replace(/viewform$/, "formResponse")}`, rating, liked, improve };
}

/** Google answers 400 when a field is missing or wrong, and sends forms that need a sign-in elsewhere. */
export async function sendFeedback(to: FormTarget, f: Feedback): Promise<boolean> {
  const body = new URLSearchParams({ [to.rating]: String(f.rating), [to.liked]: f.liked, [to.improve]: f.improve });
  const res = await fetch(to.action, { method: "POST", body, redirect: "manual", signal: AbortSignal.timeout(8_000) });
  return res.status === 200;
}
