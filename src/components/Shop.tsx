"use client";

import dynamic from "next/dynamic";
import { useRef, useState, useSyncExternalStore } from "react";
import { codeOf, errorText, post, type Moment, type Quote, type SessionReply } from "@/lib/client/api";
import { Player } from "@/lib/client/player";
import type { Played } from "@/lib/engine/challenge";
import type { FromBill } from "./BillFlow";
import { Challenge } from "./Challenge";
import { Deal } from "./Deal";
import { Landing, SAMPLE } from "./Landing";
import { LangProvider, useLang } from "./lang";
import { STOCK, Supply } from "./Supply";
import { Savings } from "./Savings";
import { Result } from "./Result";
import type { DealWork } from "./Work";

const Demo = dynamic(() => import("./Demo").then((m) => m.Demo));
const BillFlow = dynamic(() => import("./BillFlow").then((m) => m.BillFlow));
const Call = dynamic(() => import("./Call").then((m) => m.Call));
const Copilot = dynamic(() => import("./Copilot").then((m) => m.Copilot));

type Screen = { at: "landing" } | { at: "supply" } | { at: "demo" } | { at: "savings" } | { at: "bill" } | { at: "copilot"; from: FromBill | null } | { at: "deal" | "call"; first: SessionReply; back?: Moment[] } | { at: "result"; token: string; moments: Moment[]; work?: DealWork };

export const Shop = ({ start = "landing" }: { start?: "landing" | "supply" }) => <LangProvider><Screens open={start} /></LangProvider>;

/** A friend's link: /?c=… */
const fromLink = () => new URLSearchParams(location.search).get("c");
const never = () => () => {};

function Screens({ open }: { open: "landing" | "supply" }) {
  const { lang } = useLang();
  const [screen, setScreen] = useState<Screen>({ at: open });
  const [quote, setQuote] = useState<Quote>(open === "supply" ? STOCK : SAMPLE);
  const [focus, setFocus] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [dare, setDare] = useState<{ token: string; played: Played } | null>(null);
  const [left, setLeft] = useState(false);
  const link = useSyncExternalStore(never, fromLink, () => null);
  const busy = useRef(false);

  async function start(quoteNow: Quote, tip: string | null = null, at: "deal" | "call" = "deal", from: typeof dare = null) {
    if (busy.current) return;
    const q = { ...quoteNow, lang };
    busy.current = true;
    setStarting(true);
    setError(null);
    setQuote(q);
    setFocus(tip);
    setDare(from);
    const p = player ?? new Player();
    setPlayer(p);
    p.unlock();
    try {
      setScreen({ at, first: await post<SessionReply>("/api/session", () => JSON.stringify(from ? { challenge: from.token, lang } : q)) });
    } catch (e) {
      setError(errorText(codeOf(e)));
      setScreen((s) => (s.at === "savings" ? s : { at: q.quantity ? "supply" : "landing" }));
    } finally {
      busy.current = false;
      setStarting(false);
    }
  }
  const home = () => setScreen({ at: "landing" });
  /** Leaves the link behind, so a refresh opens the normal home page. */
  const leave = () => { history.replaceState(null, "", "/"); setLeft(true); setError(null); home(); };
  /** Back to the form the deal came from. */
  const change = () => setScreen({ at: quote.quantity ? "supply" : "landing" });
  /** The normal shop form cannot show a rate for stock. */
  const goods = quote.quantity ? SAMPLE : quote;
  const demo = () => setScreen({ at: "demo" });

  const shop = (from: FromBill | null) => {
    setPlayer((p) => p ?? new Player());
    setScreen({ at: "copilot", from });
  };

  if (screen.at === "bill") return <BillFlow onPractice={(q) => start({ ...goods, ...q })} onShop={shop} onBack={home} />;
  if (screen.at === "copilot" && player) return <Copilot from={screen.from} player={player} onBack={home} onSavings={() => setScreen({ at: "savings" })} />;
  if (screen.at === "savings") return <Savings starting={starting} error={error} onBack={home} onPractice={(a, keeper, tip) => start({ item: a.item, quantity: a.quantity, askingPrice: a.askingPrice, targetPrice: a.targetPrice, shopkeeperId: keeper, lang }, tip)} />;
  if (screen.at === "supply") return <Supply initial={quote} starting={starting} error={error} onStart={(q) => start(q)} onBack={() => { setError(null); if (open === "supply") history.replaceState(null, "", "/"); home(); }} />;
  if (screen.at === "demo") return <Demo onStart={() => start(SAMPLE)} onBack={home} />;
  if (screen.at === "deal" && player) {
    return <Deal key={screen.first.token} first={screen.first} back={screen.back} focus={focus} player={player} onQuit={dare ? home : change} onDemo={demo} onClosed={(token, moments, work) => setScreen({ at: "result", token, moments, work })} />;
  }
  if (screen.at === "call") return <Call key={screen.first.token} first={screen.first} onQuit={home} onClosed={(token) => setScreen({ at: "result", token, moments: [] })} />;
  if (screen.at === "result") return <Result key={screen.token} token={screen.token} moments={screen.moments} work={screen.work} onReplay={(first, back) => { player?.unlock(); setScreen({ at: "deal", first, back }); }} item={quote.item} keeper={quote.shopkeeperId} rival={dare?.played ?? null} onRetry={() => start(quote, focus, "deal", dare)} onShop={() => shop({ item: quote.item, askingPrice: quote.askingPrice, targetPrice: quote.targetPrice })} onSavings={() => setScreen({ at: "savings" })} onChange={dare ? leave : change} />;
  if (link && !left) return <Challenge token={link} starting={starting} error={error} onHome={leave} onStart={({ played, ...q }) => start({ ...q, lang }, null, "deal", { token: link, played })} />;
  return <Landing initial={goods} starting={starting} error={error} onStart={(q) => start(q)} onCall={(q) => start({ ...q, shopkeeperId: "stubborn" }, null, "call")} onDemo={demo} onBill={() => setScreen({ at: "bill" })} onShop={() => shop(null)} onSupply={() => { setError(null); setScreen({ at: "supply" }); }} onSavings={() => { setError(null); setScreen({ at: "savings" }); }} />;
}
