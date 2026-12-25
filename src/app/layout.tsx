import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Mukta, Newsreader, Tiro_Devanagari_Hindi } from "next/font/google";
import "./globals.css";

const display = Newsreader({ variable: "--font-newsreader", subsets: ["latin", "latin-ext"], axes: ["opsz"] });
const displayHindi = Tiro_Devanagari_Hindi({ variable: "--font-tiro", subsets: ["devanagari"], weight: "400" });
const body = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin", "latin-ext"] });
const bodyHindi = Mukta({ variable: "--font-mukta", subsets: ["devanagari"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://molbhav-six.vercel.app"),
  title: "MolBhav: practise bargaining by voice",
  description: "A voice bargaining coach for Indian shoppers, built on Sarvam AI.",
  openGraph: { type: "website", siteName: "MolBhav", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "MolBhav" },
};
export const viewport: Viewport = { themeColor: "#ff7a0e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${displayHindi.variable} ${body.variable} ${bodyHindi.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
