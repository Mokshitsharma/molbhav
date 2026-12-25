# Scripted negotiations

Run: 2026-12-25T09:09:18.325Z. 20 negotiations, 80 buyer lines written and labelled by the project before the first run. Typed text, not speech.

| Check | Result |
|---|---|
| Intent correct (Sarvam 105B) | 78/80 (98%) |
| Offer amount correct (Sarvam 105B) | 77/80 (96%) |
| Tactic correct (Sarvam 105B) | 80/80 (100%) |
| Intent and amount correct (keyword baseline) | 71/80 (89%) |
| Replies used as written | 76/79 (96%) |
| Replies replaced by a template | wrong_price 2, out_of_character 1 |
| Wrong price shown to the buyer | 0 |
| Floor broken | 0 |
| Price rose | 0 |
| API errors | 0 |
| Outcomes | deal 6, open 13, buyer_left 1 |

## Misread lines

- n12 "achha paune paanch hazaar": wanted offer 4750, got offer 4800
- n17 "what's your last price?": wanted ask_discount -, got question -
- n18 "sava do hazaar": wanted offer 2250, got offer 2500
- n17 "the other shop quoted 2000, can you match it?": wanted offer 2000, got ask_discount -
