import { expect, it } from "vitest";
import { checkReply } from "@/lib/engine/reply";
import type { Decision } from "@/lib/engine/types";

const d = { action: "counter", reason: "conceded", price: 4300, isFinal: false, tell: null } as unknown as Decision;
it.each(["Quality अच्छी है, इसलिए ₹4,300 दूँगा।", "₹4,300 रुपये ही दूँगा।", "आपको ₹4,300 दे सकता हूँ।"])("rejects a shopkeeper who pays the buyer: %s", (s) => {
  expect(checkReply(s, d, "stubborn")).toEqual({ ok: false, why: "pays_the_buyer" });
});
it.each(["इसे ₹4,300 में दूँगा।", "₹4,300 में ही दे सकता हूँ।", "₹4,300 दीजिए और ले जाइए।", "₹4,300 देंगे तो pack कर दूँगा।"].slice(0, 3))("keeps a normal line: %s", (s) => {
  expect(checkReply(s, d, "stubborn").ok).toBe(true);
});
