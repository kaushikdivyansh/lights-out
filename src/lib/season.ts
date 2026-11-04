/*
  Season facts in one place, so the yearly update is one edit.
  Anything a chapter states about the current rules, grid, tyres or points
  should come from here rather than being written into the copy.
*/

export type PowerUnit = "Mercedes" | "Ferrari" | "Honda" | "Red Bull Ford" | "Audi";

export type Team = {
  slug: string;
  name: string;
  powerUnit: PowerUnit;
  /** Race drivers for the season (stand-ins for a race or two aren't listed). */
  drivers: readonly [string, string];
  /** Who runs the team now. Alpine has no formal principal; its de facto boss is named. */
  principal: string;
};

export const season = {
  year: 2026,
  /** When the line-ups and team bosses were last checked. */
  rosterAsOf: "November 2026",

  car: {
    wheelbaseMm: 3400,
    widthMm: 1900,
    minWeightKg: 768,
  },

  points: {
    race: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
    sprint: [8, 7, 6, 5, 4, 3, 2, 1],
    /** The bonus point for the fastest lap was scrapped from 2025. */
    fastestLap: 0,
    sprintWeekends: 6,
    sprintDistanceKm: 100,
    /**
     * A real title fight, to show how the points add up: the top five of the
     * 2025 drivers' championship, from formula1.com/en/results/2025. Verstappen
     * won the most races and still lost the title by two points. `team` is a
     * slug from `teams` below.
     */
    example: {
      year: 2025,
      standings: [
        { driver: "Lando Norris", team: "mclaren", points: 423, wins: 7 },
        { driver: "Max Verstappen", team: "red-bull", points: 421, wins: 8 },
        { driver: "Oscar Piastri", team: "mclaren", points: 410, wins: 7 },
        { driver: "George Russell", team: "mercedes", points: 319, wins: 2 },
        { driver: "Charles Leclerc", team: "ferrari", points: 242, wins: 0 },
      ],
    },
  },

  tyres: {
    supplier: "Pirelli",
    /** Hardest to softest. Pirelli dropped the C6 for 2026. */
    dry: ["C1", "C2", "C3", "C4", "C5"],
    /** Each race weekend gets three of the dry compounds, named by colour. */
    perWeekend: [
      { name: "Hard", color: "white" },
      { name: "Medium", color: "yellow" },
      { name: "Soft", color: "red" },
    ],
    wet: [
      { name: "Intermediate", color: "green" },
      { name: "Wet", color: "blue" },
    ],
    /** Sets per driver on a normal weekend. The dry split is the usual one; it can vary. */
    allocation: { dry: 13, drySplit: { soft: 8, medium: 3, hard: 2 }, intermediate: 4, wet: 3 },
    /** In a dry race every driver must use at least this many different dry compounds. */
    compoundsPerDryRace: 2,
    /** Real 2026 choices, showing that "soft" means a different rubber at each track. */
    examples: [
      { race: "Japanese GP", hard: "C1", medium: "C2", soft: "C3" },
      { race: "United States GP", hard: "C2", medium: "C3", soft: "C4" },
      { race: "Monaco GP", hard: "C3", medium: "C4", soft: "C5" },
    ],
  },

  /** Session order on a normal and a sprint weekend. Practice sessions are an hour. */
  weekend: {
    standard: [
      { day: "Friday", sessions: [{ name: "Practice 1", kind: "practice" }, { name: "Practice 2", kind: "practice" }] },
      { day: "Saturday", sessions: [{ name: "Practice 3", kind: "practice" }, { name: "Qualifying", kind: "qualifying" }] },
      { day: "Sunday", sessions: [{ name: "Grand Prix", kind: "race" }] },
    ],
    sprint: [
      { day: "Friday", sessions: [{ name: "Practice 1", kind: "practice" }, { name: "Sprint Qualifying", kind: "qualifying" }] },
      { day: "Saturday", sessions: [{ name: "Sprint", kind: "race" }, { name: "Qualifying", kind: "qualifying" }] },
      { day: "Sunday", sessions: [{ name: "Grand Prix", kind: "race" }] },
    ],
  },

  /** 22 cars: six drop out after Q1 and six more after Q2, leaving ten to fight for pole. */
  qualifying: {
    cars: 22,
    outPerRound: 6,
    minutes: { Q1: 18, Q2: 15 },
  },

  race: {
    /** Grands prix run the fewest laps that cover 305 km (Monaco is shorter). */
    distanceKm: 305,
  },

  /** What a team may spend on its car in a season (drivers' pay and a few other costs excluded). */
  costCapMillionUsd: 215,

  pitLane: {
    speedLimitKmh: 80,
    monacoKmh: 60,
  },

  powerUnits: ["Mercedes", "Ferrari", "Honda", "Red Bull Ford", "Audi"] satisfies readonly PowerUnit[],

  teams: [
    { slug: "mclaren", name: "McLaren", powerUnit: "Mercedes", drivers: ["Lando Norris", "Oscar Piastri"], principal: "Andrea Stella" },
    { slug: "mercedes", name: "Mercedes", powerUnit: "Mercedes", drivers: ["George Russell", "Kimi Antonelli"], principal: "Toto Wolff" },
    { slug: "red-bull", name: "Red Bull", powerUnit: "Red Bull Ford", drivers: ["Max Verstappen", "Isack Hadjar"], principal: "Laurent Mekies" },
    { slug: "ferrari", name: "Ferrari", powerUnit: "Ferrari", drivers: ["Charles Leclerc", "Lewis Hamilton"], principal: "Fred Vasseur" },
    { slug: "williams", name: "Williams", powerUnit: "Mercedes", drivers: ["Alex Albon", "Carlos Sainz"], principal: "James Vowles" },
    { slug: "racing-bulls", name: "Racing Bulls", powerUnit: "Red Bull Ford", drivers: ["Liam Lawson", "Arvid Lindblad"], principal: "Alan Permane" },
    { slug: "aston-martin", name: "Aston Martin", powerUnit: "Honda", drivers: ["Fernando Alonso", "Lance Stroll"], principal: "Adrian Newey" },
    // Haas dropped Esteban Ocon for the rest of 2026 after the Mexico City GP weekend, where Ryo Hirakawa stood in.
    // Câmara, already signed for 2027, takes the seat from São Paulo; Haas has named him for that race so far.
    { slug: "haas", name: "Haas", powerUnit: "Ferrari", drivers: ["Oliver Bearman", "Rafael Câmara"], principal: "Ayao Komatsu" },
    { slug: "audi", name: "Audi", powerUnit: "Audi", drivers: ["Nico Hülkenberg", "Gabriel Bortoleto"], principal: "Mattia Binotto" },
    { slug: "alpine", name: "Alpine", powerUnit: "Mercedes", drivers: ["Pierre Gasly", "Franco Colapinto"], principal: "Flavio Briatore (executive advisor)" },
    { slug: "cadillac", name: "Cadillac", powerUnit: "Ferrari", drivers: ["Sergio Pérez", "Valtteri Bottas"], principal: "Marcin Budkowski" },
  ] satisfies readonly Team[],
} as const;
