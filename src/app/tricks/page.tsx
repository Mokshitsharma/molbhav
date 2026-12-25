import type { Metadata } from "next";
import { Tricks } from "@/components/Tricks";

export const metadata: Metadata = { title: "8 shopkeeper tricks: MolBhav", description: "What shopkeepers say to stop you bargaining, and polite replies." };

export default function Page() {
  return <Tricks />;
}
