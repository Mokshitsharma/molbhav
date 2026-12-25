import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Feedback, FEEDBACK_ON } from "@/components/Feedback";

export const metadata: Metadata = { title: "Feedback: MolBhav", description: "Rate MolBhav and say what to fix." };

export default function Page() {
  if (!FEEDBACK_ON) notFound();
  return <Feedback />;
}
