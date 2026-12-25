import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MolBhav: practise bargaining", short_name: "MolBhav", description: "A voice bargaining coach for Indian shoppers.",
    start_url: "/", display: "standalone", background_color: "#fcfcfd", theme_color: "#1e2033",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
