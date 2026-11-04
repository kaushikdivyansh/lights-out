/** Where the site is hosted, for canonical URLs, share links and the sitemap. NEXT_PUBLIC_SITE_URL overrides it;
    without it a production build uses the real domain, so a missing variable never ships localhost links. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" ? "https://lightsout.fyi" : "http://localhost:3000");

export const SITE_NAME = "Lights Out";

export const SITE_DESCRIPTION =
  "A visual guide to Formula 1 for complete beginners: the race weekend, the car, the teams and drivers, tyres, tracks, corners, handling and driving styles.";
