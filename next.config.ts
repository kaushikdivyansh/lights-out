import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Files in public/ are served with max-age=0, so a return visit rechecks all ~300 of the car's
  // frames. Their URLs carry FRAMES_VERSION (src/lib/car-parts.ts), so they can be kept for good.
  async headers() {
    return [
      {
        source: "/car/frames/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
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
