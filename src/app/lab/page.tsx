import type { Metadata } from "next";
import { Lab } from "@/components/Lab";

export const metadata: Metadata = { title: "Strategy Lab: MolBhav", description: "7,500 simulated bargains, five ways to bargain." };

export default function Page() {
  return <Lab />;
}
