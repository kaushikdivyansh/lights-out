/*
  The chapters in reading order, in two parts. A beginner first learns to follow
  a race (what happens on a Sunday, the car, the teams and drivers, tyre strategy, the tracks), then
  why drivers do what they do. Numbers follow this order; URLs use the slug, so
  reordering never breaks a link.
*/

export type Part = { id: "follow" | "driving"; title: string; blurb: string };

export const parts: Part[] = [
  { id: "follow", title: "Follow a race", blurb: "What happens on a race weekend, the car, the teams and drivers, the tyre strategy that decides it, and the tracks they race on." },
  { id: "driving", title: "Understand the driving", blurb: "Why every corner is driven differently, what a car that won’t turn feels like, and how drivers differ." },
];

export type Chapter = {
  number: string;
  slug: string;
  title: string;
  blurb: string;
  part: Part["id"];
  ready: boolean;
};

export const chapters: Chapter[] = [
  {
    number: "01",
    slug: "first-race",
    title: "Your first race",
    blurb: "Practice, qualifying, flags, safety cars and pit stops: everything you need to follow a Sunday.",
    part: "follow",
    ready: true,
  },
  {
    number: "02",
    slug: "the-car",
    title: "The car",
    blurb: "Take a modern F1 car apart, piece by piece, as you scroll.",
    part: "follow",
    ready: true,
  },
  {
    number: "03",
    slug: "teams",
    title: "The teams",
    blurb: "Where every team on the grid came from, and what they’ve won.",
    part: "follow",
    ready: true,
  },
  {
    number: "04",
    slug: "drivers",
    title: "The drivers",
    blurb: "Who is on the grid, how they got there, what the job does to a body, and the champions before them.",
    part: "follow",
    ready: true,
  },
  {
    number: "05",
    slug: "tyres",
    title: "Tyres",
    blurb: "Soft, medium, hard, and the ones for rain. How rubber decides races.",
    part: "follow",
    ready: true,
  },
  {
    number: "06",
    slug: "tracks",
    title: "The tracks",
    blurb: "Every circuit on the calendar, in 3D, split into the three sectors the timing screen shows.",
    part: "follow",
    ready: true,
  },
  {
    number: "07",
    slug: "corners",
    title: "Corners",
    blurb: "Hairpins, chicanes, esses and sweepers. Why every corner is driven differently.",
    part: "driving",
    ready: true,
  },
  {
    number: "08",
    slug: "handling",
    title: "Handling",
    blurb: "Understeer, oversteer, and what a driver means by a car that won’t turn.",
    part: "driving",
    ready: true,
  },
  {
    number: "09",
    slug: "driving-styles",
    title: "Driving styles",
    blurb: "Late brakers, smooth operators, and why two drivers can’t share a setup.",
    part: "driving",
    ready: true,
  },
];

export function getChapter(slug: string) {
  return chapters.find((c) => c.slug === slug);
}

/** The chapter after this one, ready or not. */
export function nextChapter(slug: string) {
  const i = chapters.findIndex((c) => c.slug === slug);
  return i >= 0 ? chapters[i + 1] : undefined;
}

/** The first chapter after this one that is ready to read. */
export function nextReadyChapter(slug: string) {
  const i = chapters.findIndex((c) => c.slug === slug);
  return i >= 0 ? chapters.slice(i + 1).find((c) => c.ready) : undefined;
}
