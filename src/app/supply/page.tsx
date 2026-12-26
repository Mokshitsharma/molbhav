import type { Metadata } from "next";
import { Shop } from "@/components/Shop";

export const metadata: Metadata = { title: "For shop owners: MolBhav", description: "Practise bargaining with a company over the rate of your stock. See what one rupee is worth on the whole order." };

export default function Page() {
  return <Shop start="supply" />;
}
