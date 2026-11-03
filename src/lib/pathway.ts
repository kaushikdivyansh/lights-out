/*
  How a driver gets to F1: the junior ladder and the superlicence. From the
  FIA International Sporting Code, Appendix L 2026 (published 23 June 2026),
  Article 13.1 and Supplement 1, plus the FIA's own description of the
  single-seater pathway. Points are for the final championship position.
*/

export const superlicence = {
  /** Points needed, counted over the last three seasons (or two plus the current one). */
  points: 40,
  years: 3,
  minAge: 18,
  /** The FIA may grant one a year early to an outstanding driver. */
  discretionAge: 17,
  /** Seasons of single-seater racing needed (80% of each). */
  seasons: 2,
};

export type SeriesKey = "karting" | "f4" | "fr" | "f3" | "f2";

/** Superlicence points for 1st to 10th in the championship. `short` is the builder's label, small enough for a phone. */
export const series: Record<SeriesKey, { name: string; short: string; points: number[] }> = {
  karting: { name: "Karting World Championship (Senior)", short: "Karting", points: [4, 3, 2, 1, 0, 0, 0, 0, 0, 0] },
  f4: { name: "Formula 4 (each national championship)", short: "Formula 4", points: [12, 10, 7, 5, 3, 2, 1, 0, 0, 0] },
  fr: { name: "Formula Regional European Championship", short: "Regional", points: [25, 20, 15, 10, 7, 5, 3, 2, 1, 0] },
  f3: { name: "FIA Formula 3", short: "Formula 3", points: [30, 25, 20, 15, 12, 9, 7, 5, 3, 2] },
  f2: { name: "FIA Formula 2", short: "Formula 2", points: [40, 40, 40, 30, 20, 10, 8, 6, 4, 3] },
};

/** The usual ladder, bottom to top. */
export const ladder: { key: SeriesKey | "f1"; name: string; note: string }[] = [
  { key: "karting", name: "Karting", note: "Where almost every F1 driver starts. FIA championships are open from age 12." },
  { key: "f4", name: "Formula 4", note: "The first real racing car, from age 15. Many countries run their own championship." },
  { key: "fr", name: "Formula Regional", note: "A faster car and a step up in difficulty." },
  { key: "f3", name: "Formula 3", note: "International, and it races on F1 weekends." },
  { key: "f2", name: "Formula 2", note: "The last step, also on F1 weekends. Finishing in the top three is enough for a superlicence on its own." },
  { key: "f1", name: "Formula 1", note: `From age ${superlicence.minAge}, with a superlicence.` },
];
