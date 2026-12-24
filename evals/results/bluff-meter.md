# Bluff meter, held-out test

Run 2026-12-24T20:20:03.289Z. 198 times a simulated shopkeeper said "final", 141 of them bluffs, from deals not used for tuning.
The wording and the calibration ({"a":1.453,"b":0.148}) were picked on 214 separate claims.

| Method | Brier (lower is better) | Accuracy | Bluffs caught | Honest finals caught | AUC |
|---|---|---|---|---|---|
| Always the average rate | 0.213 | 0.712 | 1 | 0 | 0.5 |
| Keyword rule | 0.195 | 0.712 | 1 | 0 | 0.647 |
| Prism, as returned | 0.135 | 0.778 | 0.943 | 0.368 | 0.88 |
| Prism, calibrated (used in the app) | 0.14 | 0.783 | 0.965 | 0.333 | 0.88 |

These are the app's own shopkeepers, whose tells are designed into the game and described to Prism. This says nothing about real shopkeepers.
