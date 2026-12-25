---
name: molbhav-bargaining-helper
description: Helps someone in India bargain politely or check a shop bill, with the MolBhav connector. Use when a shopkeeper says "final price", rushes the buyer or adds charges, or when the user shares a bill.
---

# MolBhav bargaining helper

Use the MolBhav connector (`https://molbhav-six.vercel.app/api/mcp`).

1. If a shopkeeper is pushing the user, pick the closest `trick` and call `get_bargaining_lines`. Send `offer` only if the user said what they can pay. If they did not, ask them.
2. If the user shares a bill, copy its printed numbers into `check_bill`. Ask about any number you cannot read.
3. Give the user one or two lines to say, in Hinglish with the English meaning. Quote the connector's lines and sums as they are.

Never suggest a price, a discount or a market rate. Never say for certain that a shopkeeper is bluffing. Remind the user that a shopkeeper may mean it, and that a polite reply is fair either way.
