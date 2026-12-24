/** Sunita didi behind her counter. The mouth and eyes follow the turn state. */
export function Keeper({ mood }: { mood: "idle" | "listening" | "thinking" | "speaking" }) {
  return (
    <svg viewBox="0 0 200 170" className="h-full w-auto" role="img" aria-label="Sunita didi, the shopkeeper">
      <path d="M22 170c4-44 34-58 78-58s74 14 78 58z" fill="#b3203a" />
      <path d="M100 112c-34 0-60 10-72 34l22 24h30z" fill="#d9a21b" />
      <path d="M88 96h24v22c-6 9-18 9-24 0z" fill="#9c6239" />
      <path d="M52 78c-6-46 22-66 48-66s54 20 48 66c-2 22-8 36-14 44H66c-6-8-12-22-14-44z" fill="#b3203a" />
      <path d="M52 78c-6-46 22-66 48-66s54 20 48 66" fill="none" stroke="#d9a21b" strokeWidth="5" />
      <path d="M66 62c0-26 14-38 34-38s34 12 34 38z" fill="#24140f" />
      <ellipse cx="100" cy="72" rx="32" ry="38" fill="#b97a4a" />
      <path d="M68 62c4-20 18-28 32-28s28 8 32 28c-10-10-20-16-32-22-12 6-22 12-32 22z" fill="#24140f" />
      <circle cx="100" cy="53" r="4" fill="#b3203a" />
      <g fill="#24140f" className={mood === "thinking" ? "look" : "blink"}>
        <ellipse cx="87" cy="70" rx="3.6" ry="4.4" />
        <ellipse cx="113" cy="70" rx="3.6" ry="4.4" />
      </g>
      <g stroke="#24140f" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d={mood === "listening" ? "M80 59q7-6 13-2M107 57q6-4 13 2" : "M80 62q7-5 13-2M107 60q6-3 13 2"} />
      </g>
      <path d="M100 74l-4 11h7" fill="none" stroke="#8d5630" strokeWidth="2" strokeLinecap="round" />
      <circle cx="93" cy="84" r="1.8" fill="#f2c230" />
      {mood === "speaking" ? (
        <ellipse cx="100" cy="95" rx="8" ry="5" fill="#5c1420" className="talk" />
      ) : (
        <path d="M89 93q11 9 22 0" fill="none" stroke="#5c1420" strokeWidth="3" strokeLinecap="round" />
      )}
      <circle cx="67" cy="88" r="4" fill="#f2c230" />
      <circle cx="133" cy="88" r="4" fill="#f2c230" />
    </svg>
  );
}
