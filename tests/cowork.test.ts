import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTricks, parseCsv, type Edits } from "@/lib/cowork";
import shown from "@/components/tricks.json";

const csv = readFileSync("cowork/shopkeeper-tricks.csv", "utf8");
const edits = JSON.parse(readFileSync("cowork/edits.json", "utf8")) as Edits;

describe("phrasebook from Sarvam Cowork", () => {
  it("shows exactly Cowork's file plus our edits", () => {
    expect(buildTricks(csv, edits)).toEqual(shown);
    expect(shown.flatMap((t) => t.rows)).toHaveLength(40);
    expect(Object.keys(edits.lines)).toHaveLength(10);
  });
  it("reads commas and quotes inside a cell", () => {
    expect(parseCsv('a,"b, ""c"""\r\n1,2\r\n')).toEqual([["a", 'b, "c"'], ["1", "2"]]);
  });
  it("refuses a line with a price, and an edit for a line that is not there", () => {
    expect(() => buildTricks(csv, { ...edits, lines: { ...edits.lines, "Shirt at a clothes shop": { they: "₹500 final" } } })).toThrow("Check this line");
    expect(() => buildTricks(csv, { ...edits, lines: { ...edits.lines, Nowhere: { why: "x" } } })).toThrow("unknown lines");
  });
});
