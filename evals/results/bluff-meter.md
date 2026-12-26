# Bluff meter, held-out test

Run 2026-12-26T05:25:23.312Z. 187 times a simulated shopkeeper said "final", 87 of them bluffs, from deals not used for tuning.
The question wording was picked on 25 December, on 214 claims from the earlier engine. The keyword rule learned its rates on 182 separate claims from this engine.

| Method | Brier (lower is better) | Accuracy | Bluffs caught | Honest finals caught | AUC |
|---|---|---|---|---|---|
| Always the average rate | 0.259 | 0.465 | 1 | 0 | 0.5 |
| Keyword rule | 0.192 | 0.759 | 0.839 | 0.69 | 0.765 |
| Prism, as returned (used in the app) | 0.246 | 0.561 | 0.931 | 0.24 | 0.772 |

These are the app's own shopkeepers, whose tells are designed into the game and described to Prism. This says nothing about real shopkeepers.
