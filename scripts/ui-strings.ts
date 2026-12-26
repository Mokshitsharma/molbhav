/** Finds every sentence the screens can show, so a missing translation fails a test. */
import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { inScript, type Language } from "../src/lib/engine/languages";

const TABLES = new Set(["GOOD_NAMES", "MANNER", "PHASE_TEXT", "CALL_TEXT", "TACTIC_TEXT", "HEAD", "ANSWER", "ERRORS", "MISTAKES", "MISTAKE_TEXT", "TELL_TEXT", "SPARE_LINES", "STARTERS", "WAYS", "problem"]);
/** Files whose title, why, tip, name and line fields are shown through t(). */
const FIELDS: Record<string, string[]> = {
  "src/lib/engine/bill.ts": ["title", "why", "line"], "src/lib/engine/progress.ts": ["title", "tip", "name"],
  "src/lib/engine/coach.ts": ["why"], "src/lib/engine/copilot.ts": ["why"],
};
const SKIP = new Set(["keeper", "kind"]);

export function uiStrings(): string[] {
  const found = new Set<string>();
  /** Only text that can be a value: not the test in `a === "x" ? … : …`. */
  const values = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n)) { if (/\p{L}{2}/u.test(n.text.replace(/\{\w+\}/g, ""))) found.add(n.text); return; }
    if (ts.isConditionalExpression(n)) { values(n.whenTrue); values(n.whenFalse); return; }
    if (ts.isBinaryExpression(n)) { if (/^(\?\?|\|\|)$/.test(n.operatorToken.getText())) { values(n.left); values(n.right); } return; }
    if (ts.isPropertyAssignment(n)) { if (!SKIP.has(n.name.getText())) values(n.initializer); return; }
    if (ts.isElementAccessExpression(n) || ts.isCallExpression(n)) return;
    n.forEachChild(values);
  };
  const files = [...readdirSync("src/components").map((f) => `src/components/${f}`), "src/lib/client/api.ts", "src/lib/engine/score.ts", "src/lib/engine/starters.ts", ...Object.keys(FIELDS)];
  for (const f of files) {
    const src = ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const walk = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && /^(t|tr)$/.test(n.expression.getText()) && n.arguments[0]) values(n.arguments[0]);
      if (ts.isVariableDeclaration(n) && TABLES.has(n.name.getText()) && n.initializer) values(n.initializer);
      if (ts.isPropertyAssignment(n) && FIELDS[f]?.includes(n.name.getText())) values(n.initializer);
      n.forEachChild(walk);
    };
    walk(src);
    // `errorText` has one fallback outside its table.
    if (f.endsWith("api.ts")) found.add(/ERRORS\[code\] \?\? "([^"]+)"/.exec(src.text)![1]);
  }
  return [...found];
}

const same = (a: RegExpMatchArray | null, b: RegExpMatchArray | null) => JSON.stringify([...(a ?? [])].sort()) === JSON.stringify([...(b ?? [])].sort());

/** English words that may stay, as people really mix them. Verbs such as "Speaking" may not. */
const KEEP = new Set("final price bluff app ai sarvam document jpg png pdf mb bill demo live strategy lab payment offer offers target rate quantity tax voice best maximum add on product phone line bargain bluffs tap retention window google form".split(" "));

/** What is wrong with a translation, or null. Meaning is not checked here. */
export function uiProblem(source: string, text: string, lang: Language): string | null {
  if (!text) return "empty";
  if (!same(source.match(/\{\w+\}/g), text.match(/\{\w+\}/g))) return "keep every {gap} exactly once";
  if (!same(source.replace(/\{\w+\}/g, "").match(/\d[\d,]*/g), text.replace(/\{\w+\}/g, "").match(/\p{Nd}[\p{Nd},]*/gu))) return "numbers must be the same";
  if ((source.match(/₹/g) ?? []).length !== (text.match(/₹/g) ?? []).length) return "keep ₹";
  const words = source.replace(/\{\w+\}|\W+/g, "");
  if ((words || /\p{Script=Devanagari}/u.test(source)) && !(lang === "hi" ? /\p{Script=Devanagari}/u : /./u).test(text)) return "wrong script";
  if (words && !inScript(text, lang)) return "write it in the language's own script";
  if (/[<>]/.test(text)) return "write only the translation";
  const stray = (text.replace(/\{\w+\}/g, "").match(/[a-z]{2,}/gi) ?? []).find((w) => !KEEP.has(w.toLowerCase()));
  if (stray) return `write "${stray}" in ${lang === "hi" || lang === "mr" ? "Devanagari" : "the language's own script"}`;
  if (text.length > source.length * 2 + 25) return "too long";
  return null;
}
