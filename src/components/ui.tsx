export function Frame({ children, scroll = false }: { children: React.ReactNode; scroll?: boolean }) {
  return (
    <main className={`mx-auto flex w-full max-w-md flex-col bg-cloth shadow-2xl ${scroll ? "min-h-dvh" : "h-dvh"}`}>
      <header className="shrink-0">
        <div className="awning" />
        <p className="signboard py-1.5 text-center font-display text-2xl font-extrabold">मोलभाव <span className="text-marigold">MolBhav</span></p>
      </header>
      {children}
    </main>
  );
}

/** An arrow fits every language on a small phone. */
export function SendIcon() {
  return <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

export function Bubble({ who, name, children }: { who: "buyer" | "shopkeeper"; name: string; children: React.ReactNode }) {
  return (
    <p className={`w-fit max-w-[85%] rounded-2xl px-4 py-2.5 ${who === "buyer" ? "ml-auto rounded-br-sm bg-teal text-white" : "rounded-bl-sm bg-white"}`}>
      <span className="sr-only">{who === "buyer" ? "You: " : `${name}: `}</span>
      {children}
    </p>
  );
}
