# Bluff meter, held-out test

Run 2026-12-24T20:20:03.289Z. 198 times a simulated shopkeeper said "final", 141 of them bluffs, from deals not used for tuning.
The question wording was picked on 214 separate claims.

| Method | Brier (lower is better) | Accuracy | Bluffs caught | Honest finals caught | AUC |
|---|---|---|---|---|---|
| Always the average rate | 0.213 | 0.712 | 1 | 0 | 0.5 |
| Keyword rule | 0.195 | 0.712 | 1 | 0 | 0.647 |
| Prism, as returned (used in the app) | 0.135 | 0.778 | 0.943 | 0.368 | 0.88 |

These are the app's own shopkeepers, whose tells are designed into the game and described to Prism. This says nothing about real shopkeepers.

An earlier version also adjusted Prism's score with a small fitted curve. It scored 0.140 on this same test, slightly worse, and was removed on 25 Dec. The other rows are unchanged; the test was not run again.
