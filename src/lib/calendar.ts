/*
  The 2026 calendar as it was actually run, for the tracks chapter. F1 announced
  24 rounds; both April Middle East races were cancelled on 14 March 2026 and the
  Bahrain Grand Prix was later moved to Sepang in Malaysia (run 4 October),
  leaving 23. Imola left the calendar and Madrid's new Madring hosts the Spanish
  Grand Prix, with Barcelona running a separate Barcelona-Catalunya GP.

  Length, laps, distance, first grand prix and sprint weekends are from each
  formula1.com 2026 race page; corner counts from formula1.com's 2026 circuit
  guides, checked against Wikipedia (Qatar and Abu Dhabi from Wikipedia only).
  `slug` names the track's renders in public/tracks.
*/

import { RESULTS_THROUGH } from "./results";

/** The last race day results.ts covers: rounds on or before it have been run. */
export const CALENDAR_AS_OF = RESULTS_THROUGH.date;

export type TrackType = "permanent" | "street" | "hybrid";

export type Round = {
  round: number;
  slug: string;
  grandPrix: string;
  /** Race day, YYYY-MM-DD. */
  date: string;
  circuit: string;
  place: string;
  lengthKm: number;
  laps: number;
  /** The official race distance. Not always laps × length: at Suzuka and Monza the start and finish lines are in different places. */
  distanceKm: number;
  corners: number;
  type: TrackType;
  sprint: boolean;
  /** First world championship grand prix at this circuit. */
  firstGp: number;
  knownFor: string;
};

// prettier-ignore
export const calendar: Round[] = [
  { round: 1, slug: "australia", grandPrix: "Australian", date: "2026-03-08", circuit: "Albert Park Circuit", place: "Melbourne, Australia", lengthKm: 5.278, laps: 58, distanceKm: 306.124, corners: 14, type: "street", sprint: false, firstGp: 1996, knownFor: "A temporary track on the park roads around Albert Park’s lake." },
  { round: 2, slug: "china", grandPrix: "Chinese", date: "2026-03-15", circuit: "Shanghai International Circuit", place: "Shanghai, China", lengthKm: 5.451, laps: 56, distanceKm: 305.066, corners: 16, type: "permanent", sprint: true, firstGp: 2004, knownFor: "Turns 1 and 2 keep tightening, and the back straight is 1.2 km long." },
  { round: 3, slug: "japan", grandPrix: "Japanese", date: "2026-03-29", circuit: "Suzuka Circuit", place: "Suzuka, Japan", lengthKm: 5.807, laps: 53, distanceKm: 307.471, corners: 18, type: "permanent", sprint: false, firstGp: 1987, knownFor: "A figure of eight: the track crosses over itself on a bridge." },
  { round: 4, slug: "miami", grandPrix: "Miami", date: "2026-05-03", circuit: "Miami International Autodrome", place: "Miami Gardens, USA", lengthKm: 5.412, laps: 57, distanceKm: 308.326, corners: 19, type: "street", sprint: true, firstGp: 2022, knownFor: "A temporary track that winds around the Hard Rock Stadium." },
  { round: 5, slug: "canada", grandPrix: "Canadian", date: "2026-05-24", circuit: "Circuit Gilles Villeneuve", place: "Montreal, Canada", lengthKm: 4.361, laps: 70, distanceKm: 305.27, corners: 14, type: "permanent", sprint: true, firstGp: 1978, knownFor: "The “Wall of Champions” at the last chicane, hit by three champions in 1999." },
  { round: 6, slug: "monaco", grandPrix: "Monaco", date: "2026-06-07", circuit: "Circuit de Monaco", place: "Monte Carlo, Monaco", lengthKm: 3.337, laps: 78, distanceKm: 260.286, corners: 19, type: "street", sprint: false, firstGp: 1950, knownFor: "Narrow, twisting streets with barriers on both sides." },
  { round: 7, slug: "barcelona", grandPrix: "Barcelona-Catalunya", date: "2026-06-14", circuit: "Circuit de Barcelona-Catalunya", place: "Montmeló, Spain", lengthKm: 4.657, laps: 66, distanceKm: 307.236, corners: 14, type: "permanent", sprint: false, firstGp: 1991, knownFor: "For years F1’s favourite place for pre-season testing." },
  { round: 8, slug: "austria", grandPrix: "Austrian", date: "2026-06-28", circuit: "Red Bull Ring", place: "Spielberg, Austria", lengthKm: 4.326, laps: 71, distanceKm: 307.026, corners: 10, type: "permanent", sprint: false, firstGp: 1970, knownFor: "Set in a natural bowl in the Styrian mountains." },
  { round: 9, slug: "great-britain", grandPrix: "British", date: "2026-07-05", circuit: "Silverstone Circuit", place: "Silverstone, UK", lengthKm: 5.891, laps: 52, distanceKm: 306.198, corners: 18, type: "permanent", sprint: true, firstGp: 1950, knownFor: "Hosted the very first world championship race, in May 1950." },
  { round: 10, slug: "belgium", grandPrix: "Belgian", date: "2026-07-19", circuit: "Circuit de Spa-Francorchamps", place: "Stavelot, Belgium", lengthKm: 7.004, laps: 44, distanceKm: 308.054, corners: 19, type: "permanent", sprint: false, firstGp: 1950, knownFor: "The longest track of the year, and the climb through Eau Rouge and Raidillon." },
  { round: 11, slug: "hungary", grandPrix: "Hungarian", date: "2026-07-26", circuit: "Hungaroring", place: "Mogyoród, Hungary", lengthKm: 4.381, laps: 70, distanceKm: 306.63, corners: 14, type: "permanent", sprint: false, firstGp: 1986, knownFor: "So few straights that it’s often compared to a karting track." },
  { round: 12, slug: "netherlands", grandPrix: "Dutch", date: "2026-08-23", circuit: "Circuit Zandvoort", place: "Zandvoort, Netherlands", lengthKm: 4.259, laps: 72, distanceKm: 306.592, corners: 14, type: "permanent", sprint: true, firstGp: 1952, knownFor: "Steeply banked corners in the dunes, rebuilt for F1’s return in 2021." },
  { round: 13, slug: "italy", grandPrix: "Italian", date: "2026-09-06", circuit: "Autodromo Nazionale Monza", place: "Monza, Italy", lengthKm: 5.793, laps: 53, distanceKm: 306.72, corners: 11, type: "permanent", sprint: false, firstGp: 1950, knownFor: "The “Temple of Speed”: long straights and the fastest laps of the year." },
  { round: 14, slug: "spain", grandPrix: "Spanish", date: "2026-09-13", circuit: "Madring", place: "Madrid, Spain", lengthKm: 5.414, laps: 57, distanceKm: 308.399, corners: 22, type: "hybrid", sprint: false, firstGp: 2026, knownFor: "Brand new for 2026, with “La Monumental”, a long banked curve." },
  { round: 15, slug: "azerbaijan", grandPrix: "Azerbaijan", date: "2026-09-26", circuit: "Baku City Circuit", place: "Baku, Azerbaijan", lengthKm: 6.003, laps: 51, distanceKm: 306.042, corners: 20, type: "street", sprint: false, firstGp: 2016, knownFor: "A very long straight, then narrow streets past the old city walls." },
  { round: 16, slug: "malaysia", grandPrix: "Bahrain (in Malaysia)", date: "2026-10-04", circuit: "Sepang International Circuit", place: "Sepang, Malaysia", lengthKm: 5.543, laps: 56, distanceKm: 310.417, corners: 15, type: "permanent", sprint: false, firstGp: 1999, knownFor: "Back for the first time since 2017, standing in for Bahrain." },
  { round: 17, slug: "singapore", grandPrix: "Singapore", date: "2026-10-11", circuit: "Marina Bay Street Circuit", place: "Singapore", lengthKm: 4.927, laps: 62, distanceKm: 305.337, corners: 19, type: "street", sprint: true, firstGp: 2008, knownFor: "F1’s first night race, under floodlights in the city." },
  { round: 18, slug: "united-states", grandPrix: "United States", date: "2026-10-25", circuit: "Circuit of The Americas", place: "Austin, USA", lengthKm: 5.513, laps: 56, distanceKm: 308.432, corners: 20, type: "permanent", sprint: false, firstGp: 2012, knownFor: "A steep climb up to a wide, blind Turn 1." },
  { round: 19, slug: "mexico", grandPrix: "Mexico City", date: "2026-11-01", circuit: "Autódromo Hermanos Rodríguez", place: "Mexico City, Mexico", lengthKm: 4.304, laps: 71, distanceKm: 305.354, corners: 17, type: "permanent", sprint: false, firstGp: 1963, knownFor: "So high up that the thin air cuts downforce and cooling." },
  { round: 20, slug: "brazil", grandPrix: "São Paulo", date: "2026-11-08", circuit: "Interlagos", place: "São Paulo, Brazil", lengthKm: 4.309, laps: 71, distanceKm: 305.879, corners: 15, type: "permanent", sprint: false, firstGp: 1973, knownFor: "Runs anti-clockwise; the Senna S after the start is the best place to pass." },
  { round: 21, slug: "las-vegas", grandPrix: "Las Vegas", date: "2026-11-21", circuit: "Las Vegas Strip Circuit", place: "Las Vegas, USA", lengthKm: 6.201, laps: 50, distanceKm: 309.958, corners: 17, type: "street", sprint: false, firstGp: 2023, knownFor: "A night race down the Strip, past Caesars Palace and the Bellagio." },
  { round: 22, slug: "qatar", grandPrix: "Qatar", date: "2026-11-29", circuit: "Lusail International Circuit", place: "Lusail, Qatar", lengthKm: 5.419, laps: 57, distanceKm: 308.611, corners: 16, type: "permanent", sprint: false, firstGp: 2021, knownFor: "Built for motorbikes: it held Qatar’s first MotoGP race in 2004." },
  { round: 23, slug: "abu-dhabi", grandPrix: "Abu Dhabi", date: "2026-12-06", circuit: "Yas Marina Circuit", place: "Yas Island, Abu Dhabi", lengthKm: 5.281, laps: 58, distanceKm: 306.188, corners: 16, type: "permanent", sprint: false, firstGp: 2009, knownFor: "The season finale, run from day into night beside the Yas Hotel." },
];

/** Rounds already run as of CALENDAR_AS_OF. */
export const isRun = (r: Round) => r.date <= CALENDAR_AS_OF;

/** A race date as "8 Nov": short, so it fits the narrowest tiles. */
export const raceDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
