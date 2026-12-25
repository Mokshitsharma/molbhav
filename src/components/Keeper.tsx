import type { ShopkeeperId } from "@/lib/engine/types";

export type Mood = "idle" | "listening" | "thinking" | "speaking";
export const KEEPER_NAMES: Record<ShopkeeperId, string> = { friendly: "Sunita didi", stubborn: "Gupta ji", fast: "Raju bhai" };

/** The shopkeepers, and the customer in "You be the shopkeeper". */
type Face = ShopkeeperId | "buyer";
const INK = "#24140f";
const SKIN: Record<Face, string> = { buyer: "#c08a58", friendly: "#b97a4a", stubborn: "#c58d5e", fast: "#a86c40" };

function Behind({ id }: { id: Face }) {
  if (id === "buyer") {
    return (
      <>
        <path d="M60 70c0-34 18-50 40-50s40 16 40 50c0 30 6 52 2 66H58c-4-14 2-36 2-66z" fill={INK} />
        <path d="M22 170c4-44 34-56 78-56s74 12 78 56z" fill="#0b6f68" />
        <path d="M60 118l70 52h16L70 115z" fill="#f2c230" />
      </>
    );
  }
  if (id === "friendly") {
    return (
      <>
        <path d="M22 170c4-44 34-58 78-58s74 14 78 58z" fill="#b3203a" />
        <path d="M100 112c-34 0-60 10-72 34l22 24h30z" fill="#d9a21b" />
        <path d="M52 78c-6-46 22-66 48-66s54 20 48 66c-2 22-8 36-14 44H66c-6-8-12-22-14-44z" fill="#b3203a" />
        <path d="M52 78c-6-46 22-66 48-66s54 20 48 66" fill="none" stroke="#d9a21b" strokeWidth="5" />
      </>
    );
  }
  if (id === "stubborn") {
    return (
      <>
        <path d="M22 170c4-44 34-56 78-56s74 12 78 56z" fill="#f4efe2" />
        <path d="M66 116l34 54 34-54c16 3 28 8 36 18l-22 36H52l-22-36c8-10 20-15 36-18z" fill="#5a4632" />
      </>
    );
  }
  return (
    <>
      <path d="M22 170c4-44 34-56 78-56s74 12 78 56z" fill="#e0662a" />
      <path d="M78 114l22 22 22-22 8 4-30 34-30-34z" fill="#fff6e6" />
      <g stroke="#a8431a" strokeWidth="3"><path d="M44 130v40M156 130v40M66 126v44M134 126v44" /></g>
    </>
  );
}

function Hair({ id }: { id: Face }) {
  if (id === "buyer") return <path d="M66 70c-2-30 14-44 36-44 20 0 34 14 32 42-10-6-18-16-22-26-8 14-26 24-46 28z" fill={INK} />;
  if (id === "friendly") return <path d="M68 62c4-20 18-28 32-28s28 8 32 28c-10-10-20-16-32-22-12 6-22 12-32 22z" fill={INK} />;
  if (id === "stubborn") {
    return (
      <>
        <path d="M67 72c-4-8-3-18 2-24h62c5 6 6 16 2 24l-5-14H72z" fill="#8d857c" />
        <path d="M68 50c4-22 18-28 32-28s28 6 32 28c-20-6-44-6-64 0z" fill="#fff6e6" stroke="#d8cbb0" strokeWidth="2" />
      </>
    );
  }
  return <path d="M66 66c-6-30 14-42 34-42 24 0 40 12 34 42l-6-16c-14 2-30-2-40-10-4 8-12 12-16 12z" fill={INK} />;
}

function Extras({ id }: { id: Face }) {
  if (id === "buyer") return <><circle cx="100" cy="55" r="2.6" fill="#b3203a" /><circle cx="68" cy="90" r="3" fill="#f2c230" /><circle cx="132" cy="90" r="3" fill="#f2c230" /></>;
  if (id === "friendly") {
    return <><circle cx="100" cy="53" r="4" fill="#b3203a" /><circle cx="93" cy="84" r="1.8" fill="#f2c230" /><circle cx="67" cy="88" r="4" fill="#f2c230" /><circle cx="133" cy="88" r="4" fill="#f2c230" /></>;
  }
  if (id === "stubborn") {
    return (
      <>
        <g fill="none" stroke={INK} strokeWidth="2.4"><circle cx="87" cy="70" r="10" /><circle cx="113" cy="70" r="10" /><path d="M97 70h6M77 68l-9-3M123 68l9-3" /></g>
        <path d="M82 90c6-7 14-6 18-2 4-4 12-5 18 2-6 3-13 3-18-1-5 4-12 4-18 1z" fill="#8d857c" />
      </>
    );
  }
  return <path d="M86 89q14-6 28 0-7 3-14 2-7 1-14-2z" fill={INK} />;
}

/** The shopkeeper behind the counter. The face follows the turn state. */
export function Keeper({ id, mood }: { id: Face; mood: Mood }) {
  return (
    <svg viewBox="0 0 200 170" className="h-full w-auto" role="img" aria-label={id === "buyer" ? "Kavita, the buyer" : `${KEEPER_NAMES[id]}, the shopkeeper`}>
      <Behind id={id} />
      <path d="M88 96h24v22c-6 9-18 9-24 0z" fill="#8d5630" />
      <ellipse cx="100" cy="72" rx="32" ry="38" fill={SKIN[id]} />
      <Hair id={id} />
      <g fill={INK} className={mood === "thinking" ? "look" : "blink"}><ellipse cx="87" cy="70" rx="3.6" ry="4.4" /><ellipse cx="113" cy="70" rx="3.6" ry="4.4" /></g>
      <path d={mood === "listening" ? "M80 56q7-6 13-2M107 54q6-4 13 2" : id === "stubborn" ? "M80 56l13 3M107 59l13-3" : "M80 60q7-5 13-2M107 58q6-3 13 2"} stroke={INK} strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <path d="M100 74l-4 11h7" fill="none" stroke="#8d5630" strokeWidth="2" strokeLinecap="round" />
      {mood === "speaking"
        ? <ellipse cx="100" cy="97" rx="8" ry="5" fill="#5c1420" className="talk" />
        : <path d={id === "stubborn" ? "M91 98h18" : "M89 95q11 9 22 0"} fill="none" stroke="#5c1420" strokeWidth="3" strokeLinecap="round" />}
      <Extras id={id} />
    </svg>
  );
}
