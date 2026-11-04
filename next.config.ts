import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const FRAMES_DIR = "public/car/frames";

/**
  A short hash of the car's frames, put in their URLs (CarFrames.tsx). They're cached for a year,
  so a re-render needs new URLs to reach readers who have the old ones; this way it gets them
  without anyone remembering to bump a number.
*/
function framesVersion() {
  const hash = createHash("sha1");
  const files = readdirSync(FRAMES_DIR, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => path.join(f.parentPath, f.name))
    .sort();
  for (const file of files) hash.update(file).update(readFileSync(file));
  return hash.digest("hex").slice(0, 8);
}

export default function config(phase: string): NextConfig {
  return {
    cacheComponents: true,
    partialPrefetching: true,
    env: { FRAMES_VERSION: framesVersion() },
    // Files in public/ are served with max-age=0, so a return visit rechecks all ~300 of the car's
    // frames. Their URLs carry FRAMES_VERSION, so they can be kept for good. Not in `next dev`,
    // where a re-render in Blender should show up on reload.
    async headers() {
      if (phase === PHASE_DEVELOPMENT_SERVER) return [];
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
}
