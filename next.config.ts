import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Pages wait behind the loading screen until the workspace has loaded, so Next.js cannot check them for
  // instant navigation and would show an "Insight" badge on every one. Real errors still appear.
  experimental: { instantInsights: { validationLevel: "manual-warning" } },
  devIndicators: false,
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
