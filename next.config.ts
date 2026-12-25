import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Tells the page at build time whether feedback has somewhere to go.
  env: { NEXT_PUBLIC_FEEDBACK: process.env.FEEDBACK_FORM ? "1" : "" },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
