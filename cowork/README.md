# How MolBhav uses Sarvam Cowork

Sarvam Cowork drafted the phrasebook at [/tricks](https://molbhav-six.vercel.app/tricks): 8 shopkeeper tricks, with 5 lines and 5 polite replies for each, in Hinglish and English.

| File | What it is |
|---|---|
| [shopkeeper-tricks.csv](shopkeeper-tricks.csv) | The file Cowork wrote, unchanged: 40 lines |
| [edits.json](edits.json) | Our page titles, and our changes to 10 of the 40 lines |
| [src/lib/cowork.ts](../src/lib/cowork.ts) | Reads Cowork's file, applies the edits and checks every line |
| [src/components/tricks.json](../src/components/tricks.json) | The result, which the app shows |

Run `npm run cowork` to build the phrasebook again from Cowork's file.

The build stops if a line has a price in it, or if a reply has no `{offer}` slot. The only price on that page is the one the shopper types.

Cowork is a no-code workspace, so the app does not call it while you use the site. Cowork's work happens before the build, and the app shows the result.
