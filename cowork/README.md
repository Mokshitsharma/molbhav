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

The app does not call Cowork while you use the site. Cowork drafted the lines before the build, and it can call the app through the connector below.

## The MolBhav connector for Cowork

A Cowork agent can use MolBhav as a tool. The connector is an MCP server at `https://molbhav-six.vercel.app/api/mcp`, with no sign-in. Code: [route.ts](../src/app/api/mcp/route.ts) and [connector.ts](../src/lib/server/connector.ts).

| Tool | What it does |
|---|---|
| `get_bargaining_lines` | Gives 5 polite replies to one shopkeeper trick, in Hinglish and English. It puts in the price the user can pay, and never suggests one |
| `check_bill` | Adds up a bill, compares it with the printed total and lists the add-ons to bargain on |

Both tools are plain code. No model runs in them, they cost no credits and they store nothing.

### Set it up

1. Open [Cowork](https://indus.sarvam.ai/indus), then **Connectors**, then **Add Custom MCP**.
2. Name it **MolBhav**, paste `https://molbhav-six.vercel.app/api/mcp` and choose **No sign-in**.
3. Add it. Sarvam does a security review of every new connector, and its tools stay blocked until that passes. After the review Cowork should find two tools. Then turn it on for your chats.
4. To make an agent for it, use [SKILL.md](SKILL.md) as its skill.

Try this in a chat: "The shopkeeper says this is the last piece, hurry. I can pay ₹3,200. Use MolBhav and tell me what to say."
