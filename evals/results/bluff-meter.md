# Bluff meter, held-out test

187 times a simulated shopkeeper said "final", 87 of them bluffs, from deals not used for tuning.
Prism says how much the line pushes the buyer, and was right about that in 167 of 187. Code adds how far the price has come down and who is selling. The weights were fitted on 182 other claims and frozen before this test.

| Method | Brier (lower is better) | Accuracy | Bluffs caught | Honest finals caught | AUC |
|---|---|---|---|---|---|
| Always the average rate | 0.259 | 0.465 | 1 | 0 | 0.5 |
| Prism asked for the bluff directly (the meter before) | 0.246 | 0.561 | 0.931 | 0.24 | 0.772 |
| Keyword rule | 0.194 | 0.759 | 0.839 | 0.69 | 0.765 |
| Price facts only, no Prism | 0.067 | 0.925 | 0.966 | 0.89 | 0.968 |
| Keyword rule with price facts | 0.06 | 0.947 | 0.954 | 0.94 | 0.972 |
| Prism with price facts (used in the app) | 0.058 | 0.952 | 0.943 | 0.96 | 0.971 |

These are the app's own shopkeepers, whose habits and price ranges are part of the game. The weights learn those ranges, so this says nothing about real shopkeepers.
