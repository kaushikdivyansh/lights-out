/*
  The chapters in reading order, in three parts. A beginner first learns how a race works (the weekend, then the
  tyres that decide its strategy), then who and what is racing (the car, the teams, the drivers, the tracks), then
  why drivers do what they do. Numbers follow this order; URLs use the slug, so reordering never breaks a link.
*/

export type Part = { id: "race" | "field" | "driving"; title: string; blurb: string };

export const parts: Part[] = [
  { id: "race", title: "How a race works", blurb: "What happens across a race weekend, and the tyre strategy that so often decides it." },
  { id: "field", title: "The field", blurb: "Everyone and everything on the grid: the car, the teams, the drivers, and the tracks they race on." },
  { id: "driving", title: "Understand the driving", blurb: "Why every corner is driven differently, what a car that won’t turn feels like, and how drivers differ." },
];

export type Chapter = {
  number: string;
  slug: string;
  title: string;
  blurb: string;
  part: Part["id"];
  /** Chapters this one assumes you've read, shown under its introduction. */
  buildsOn?: string[];
};

export const chapters: Chapter[] = [
  {
    number: "01",
    slug: "first-race",
    title: "Your first race",
    blurb: "Practice, qualifying, flags, safety cars and pit stops. Enough to follow a race on Sunday.",
    part: "race",
  },
  {
    number: "02",
    slug: "tyres",
    title: "Tyres",
    blurb: "Soft, medium, hard, and the ones for rain. How rubber decides races.",
    part: "race",
    buildsOn: ["first-race"],
  },
  {
    number: "03",
    slug: "the-car",
    title: "The car",
    blurb: "Take a modern F1 car apart, piece by piece, as you scroll.",
    part: "field",
  },
  {
    number: "04",
    slug: "teams",
    title: "The teams",
    blurb: "Where every team on the grid came from, and what they’ve won.",
    part: "field",
  },
  {
    number: "05",
    slug: "drivers",
    title: "The drivers",
    blurb: "Who is on the grid, how they got there, what the job does to a body, and the champions before them.",
    part: "field",
  },
  {
    number: "06",
    slug: "tracks",
    title: "The tracks",
    blurb: "Every circuit on the calendar, in 3D, split into the three sectors the timing screen shows.",
    part: "field",
    buildsOn: ["first-race"],
  },
  {
    number: "07",
    slug: "corners",
    title: "Corners",
    blurb: "Hairpins, chicanes, esses and sweepers. Why every corner is driven differently.",
    part: "driving",
    buildsOn: ["the-car"],
  },
  {
    number: "08",
    slug: "handling",
    title: "Handling",
    blurb: "Understeer, oversteer, and what a driver means by a car that won’t turn.",
    part: "driving",
    buildsOn: ["corners"],
  },
  {
    number: "09",
    slug: "driving-styles",
    title: "Driving styles",
    blurb: "Late brakers, smooth operators, and why two drivers can’t share a setup.",
    part: "driving",
    buildsOn: ["corners", "handling"],
  },
];

export function getChapter(slug: string) {
  return chapters.find((c) => c.slug === slug);
}

export function previousChapter(slug: string) {
  const i = chapters.findIndex((c) => c.slug === slug);
  return i > 0 ? chapters[i - 1] : undefined;
}

export function nextChapter(slug: string) {
  const i = chapters.findIndex((c) => c.slug === slug);
  return i >= 0 ? chapters[i + 1] : undefined;
}

/** The page for returning fans: what the 2026 rules changed. Not a chapter, but some glossary terms live there. */
export const NEW_RULES = { slug: "new-in-2026", title: "What’s new in 2026" };

/** Where a glossary term is explained properly: a chapter, or the new-rules page. */
export function explainedIn(slug: string) {
  if (slug === NEW_RULES.slug) return { href: `/${slug}`, title: NEW_RULES.title };
  const c = getChapter(slug);
  return c && { href: `/${c.slug}`, title: `Chapter ${c.number}: ${c.title}` };
}
