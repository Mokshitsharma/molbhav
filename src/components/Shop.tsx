"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { codeOf, errorText, post, type Quote, type SessionReply } from "@/lib/client/api";
import { Player } from "@/lib/client/player";
import type { FromBill } from "./BillFlow";
import { Deal } from "./Deal";
import { Landing, SAMPLE } from "./Landing";
import { LangProvider, useLang } from "./lang";
import { Savings } from "./Savings";
import { Sides } from "./Sides";
import { Result } from "./Result";

const Demo = dynamic(() => import("./Demo").then((m) => m.Demo));
const BillFlow = dynamic(() => import("./BillFlow").then((m) => m.BillFlow));
const Call = dynamic(() => import("./Call").then((m) => m.Call));
const Copilot = dynamic(() => import("./Copilot").then((m) => m.Copilot));

type Screen = { at: "landing" } | { at: "demo" } | { at: "savings" } | { at: "bill" } | { at: "copilot"; from: FromBill | null } | { at: "deal" | "call"; first: SessionReply } | { at: "result"; token: string };

export const Shop = () => <LangProvider><Sides /><Screens /></LangProvider>;

function Screens() {
  const { lang } = useLang();
  const [screen, setScreen] = useState<Screen>({ at: "landing" });
  const [quote, setQuote] = useState<Quote>(SAMPLE);
  const [focus, setFocus] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const busy = useRef(false);

  async function start(quoteNow: Quote, tip: string | null = null, at: "deal" | "call" = "deal") {
    if (busy.current) return;
    const q = { ...quoteNow, lang };
    busy.current = true;
    setStarting(true);
    setError(null);
    setQuote(q);
    setFocus(tip);
    const p = player ?? new Player();
    setPlayer(p);
    p.unlock();
    try {
      setScreen({ at, first: await post<SessionReply>("/api/session", () => JSON.stringify(q)) });
    } catch (e) {
      setError(errorText(codeOf(e)));
      setScreen((s) => (s.at === "savings" ? s : { at: "landing" }));
    } finally {
      busy.current = false;
      setStarting(false);
    }
  }
  const home = () => setScreen({ at: "landing" });
  const demo = () => setScreen({ at: "demo" });

  const shop = (from: FromBill | null) => {
    setPlayer((p) => p ?? new Player());
    setScreen({ at: "copilot", from });
  };

  if (screen.at === "bill") return <BillFlow onPractice={(q) => start({ ...quote, ...q })} onShop={shop} onBack={home} />;
  if (screen.at === "copilot" && player) return <Copilot from={screen.from} player={player} onBack={home} onSavings={() => setScreen({ at: "savings" })} />;
  if (screen.at === "savings") return <Savings starting={starting} error={error} onBack={home} onPractice={(a, keeper, tip) => start({ item: a.item, askingPrice: a.askingPrice, targetPrice: a.targetPrice, shopkeeperId: keeper, lang }, tip)} />;
  if (screen.at === "demo") return <Demo onStart={() => start(SAMPLE)} onBack={home} />;
  if (screen.at === "deal" && player) {
    return <Deal key={screen.first.token} first={screen.first} focus={focus} player={player} onQuit={home} onDemo={demo} onClosed={(token) => setScreen({ at: "result", token })} />;
  }
  if (screen.at === "call") return <Call key={screen.first.token} first={screen.first} onQuit={home} onClosed={(token) => setScreen({ at: "result", token })} />;
  if (screen.at === "result") return <Result token={screen.token} item={quote.item} keeper={quote.shopkeeperId} onRetry={() => start(quote, focus)} onShop={() => shop({ item: quote.item, askingPrice: quote.askingPrice, targetPrice: quote.targetPrice })} onSavings={() => setScreen({ at: "savings" })} onChange={home} />;
  return <Landing initial={quote} starting={starting} error={error} onStart={(q) => start(q)} onCall={(q) => start({ ...q, shopkeeperId: "stubborn" }, null, "call")} onDemo={demo} onBill={() => setScreen({ at: "bill" })} onShop={() => shop(null)} onSavings={() => { setError(null); setScreen({ at: "savings" }); }} />;
}
