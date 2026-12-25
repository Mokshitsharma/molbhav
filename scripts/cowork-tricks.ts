/** Builds the phrasebook on /tricks from the file Sarvam Cowork wrote, plus our edits. Run: npm run cowork */
import { readFileSync, writeFileSync } from "node:fs";
import { buildTricks } from "../src/lib/cowork";

const tricks = buildTricks(readFileSync("cowork/shopkeeper-tricks.csv", "utf8"), JSON.parse(readFileSync("cowork/edits.json", "utf8")));
writeFileSync("src/components/tricks.json", JSON.stringify(tricks, null, 1) + "\n");
console.log(`${tricks.length} tricks, ${tricks.reduce((n, t) => n + t.rows.length, 0)} lines written to src/components/tricks.json`);
