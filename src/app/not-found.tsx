import type { Metadata } from "next";
import Link from "next/link";
import { Keeper } from "@/components/Keeper";
import { Frame } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found: MolBhav" };

export default function NotFound() {
  return (
    <Frame scroll>
      <div className="stage flex justify-center pt-6"><div className="h-40"><Keeper id="friendly" mood="idle" /></div></div>
      <div className="flex flex-1 flex-col gap-4 px-5 pt-6 text-center">
        <h1 className="font-display text-3xl leading-tight font-medium">This shop is closed</h1>
        <p className="text-ink/80">There is no page here. The market is open, though.</p>
        <Link href="/" className="btn py-3.5 text-lg">Start bargaining</Link>
      </div>
    </Frame>
  );
}
