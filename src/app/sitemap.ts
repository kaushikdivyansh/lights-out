import { readFileSync } from "node:fs";
import type { MetadataRoute } from "next";
import { chapters, NEW_RULES } from "@/lib/chapters";
import { glossary } from "@/lib/glossary";
import { lastChanged, latest, linesLastChanged } from "@/lib/last-modified";
import { SITE_URL } from "@/lib/site";

/*
  The files that hold each page's own words and data, for its last-modified date. Shared parts (the menu, chapter
  footers, the chapter list) are left out, so a change to them doesn't mark every page as new. Add a page's new
  component folders or data files here when it gains them.
*/
const SOURCES: Record<string, string[]> = {
  "": ["src/app/page.tsx"],
  "first-race": ["src/app/first-race", "src/components/race"],
  tyres: ["src/app/tyres", "src/components/tyres", "src/lib/tyres.ts"],
  "the-car": ["src/app/the-car", "src/components/car", "src/lib/car-parts.ts", "src/lib/car-labels.json"],
  teams: ["src/app/teams", "src/components/teams", "src/lib/teams.ts", "src/lib/results.ts"],
  drivers: [
    "src/app/drivers",
    "src/components/drivers",
    "src/lib/drivers.ts",
    "src/lib/champions.ts",
    "src/lib/pathway.ts",
    "src/lib/results.ts",
  ],
  tracks: [
    "src/app/tracks",
    "src/components/tracks",
    "src/lib/tracks.ts",
    "src/lib/track",
    "src/lib/track-labels.json",
    "src/lib/calendar.ts",
    "src/lib/results.ts",
  ],
  corners: ["src/app/corners", "src/components/corners", "src/lib/corners.ts"],
  handling: ["src/app/handling", "src/components/handling"],
  "driving-styles": ["src/app/driving-styles", "src/components/styles"],
  [NEW_RULES.slug]: [`src/app/${NEW_RULES.slug}`, "src/lib/season.ts"],
  glossary: ["src/app/glossary/page.tsx", "src/lib/glossary.ts"],
};

const GLOSSARY_FILE = "src/lib/glossary.ts";

/** Each glossary term's date: its page template, or its own entry in glossary.ts, whichever changed last. */
function termDates(): Map<string, Date | undefined> {
  const template = lastChanged(["src/app/glossary/[slug]"]);
  const lines = readFileSync(GLOSSARY_FILE, "utf8").split("\n");
  const dates = new Map<string, Date | undefined>();
  for (const slug of Object.keys(glossary)) {
    // an entry opens with `  slug: {` or `  "slug": {` and closes with the next `  },`
    const start = lines.findIndex((l) => l === `  ${slug}: {` || l === `  "${slug}": {`);
    const end = start < 0 ? -1 : lines.findIndex((l, i) => i > start && l === "  },");
    dates.set(slug, end < 0 ? undefined : latest(template, linesLastChanged(GLOSSARY_FILE, start + 1, end + 1)));
  }
  return dates;
}

function page(slug: string, priority: number): MetadataRoute.Sitemap[number] {
  return {
    url: slug ? `${SITE_URL}/${slug}` : SITE_URL,
    lastModified: lastChanged(SOURCES[slug] ?? []),
    priority,
  };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const terms = termDates();
  return [
    page("", 1),
    ...chapters.map((c) => page(c.slug, 0.9)),
    page(NEW_RULES.slug, 0.8),
    page("glossary", 0.7),
    ...Object.keys(glossary).map((slug) => ({
      url: `${SITE_URL}/glossary/${slug}`,
      lastModified: terms.get(slug),
      priority: 0.5,
    })),
  ];
}
