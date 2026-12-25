import type { Metadata, Viewport } from "next";
import { Baloo_2, Mukta } from "next/font/google";
import "./globals.css";

const display = Baloo_2({ variable: "--font-baloo", subsets: ["latin", "devanagari"], weight: ["700", "800"] });
const body = Mukta({ variable: "--font-mukta", subsets: ["latin", "devanagari"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://molbhav-six.vercel.app"),
  title: "MolBhav: practise bargaining by voice",
  description: "A voice bargaining coach for Indian shoppers, built on Sarvam AI.",
  openGraph: { type: "website", siteName: "MolBhav", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "MolBhav" },
};
export const viewport: Viewport = { themeColor: "#0b4f4a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
