import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const dubbed = JSON.parse(/DUBBED: Language\[\] = (\[.*?\])/.exec(readFileSync("src/components/Lesson.tsx", "utf8"))![1]) as string[];

it.each(dubbed)("lesson in %s has a video and captions that fit it", (lang) => {
  expect(existsSync(`public/lesson/${lang}.mp4`)).toBe(true);
  const vtt = readFileSync(`public/lesson/${lang}.vtt`, "utf8");
  expect(vtt.startsWith("WEBVTT\n\n")).toBe(true);
  expect(vtt).not.toMatch(/\d\d:\d\d:\d\d,\d/);
  expect(vtt.match(/-->/g)).toHaveLength(5);
  expect(Math.max(...[...vtt.matchAll(/--> 00:00:(\d\d)/g)].map((m) => Number(m[1])))).toBeLessThanOrEqual(26);
});
