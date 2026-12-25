import type { Metadata } from "next";
import { Sell } from "@/components/Sell";

export const metadata: Metadata = { title: "You be the shopkeeper: MolBhav", description: "Say “final price” in your own voice. Can you fool the AI buyer?" };

export default function Page() {
  return <Sell />;
}
