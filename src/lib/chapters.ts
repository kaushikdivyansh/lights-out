export type Chapter = {
  number: string;
  slug: string;
  title: string;
  blurb: string;
  ready: boolean;
};

export const chapters: Chapter[] = [
  {
    number: "01",
    slug: "corners",
    title: "Corners",
    blurb: "Hairpins, chicanes, esses and sweepers. Why every corner is driven differently.",
    ready: true,
  },
  {
    number: "02",
    slug: "handling",
    title: "Handling",
    blurb: "Understeer, oversteer, and what a driver means by a car that won’t turn.",
    ready: false,
  },
  {
    number: "03",
    slug: "tyres",
    title: "Tyres",
    blurb: "Soft, medium, hard, and the ones for rain. How rubber decides races.",
    ready: false,
  },
  {
    number: "04",
    slug: "the-car",
    title: "The car",
    blurb: "Take a modern F1 car apart, piece by piece, as you scroll.",
    ready: false,
  },
  {
    number: "05",
    slug: "driving-styles",
    title: "Driving styles",
    blurb: "Late brakers, smooth operators, and why two drivers can’t share a setup.",
    ready: false,
  },
  {
    number: "06",
    slug: "teams",
    title: "The teams",
    blurb: "Where every team on the grid came from, and what they’ve won.",
    ready: false,
  },
];

export function getChapter(slug: string) {
  return chapters.find((c) => c.slug === slug);
}
