import { season } from "./season";
import { seasonChampions, seasonWins } from "./results";

/*
  The drivers on the grid, for the drivers chapter. Names match the line-ups in
  season.ts, which stays the one place a driver change is made; this file adds
  who each driver is.

  Titles and wins below run to the end of 2025, checked against formula1.com's
  driver pages and Wikipedia, and the win totals against an archived copy of
  Wikipedia's "List of Formula One Grand Prix winners" correct as of the 2025
  Abu Dhabi GP. `drivers` adds this season's from results.ts, so the totals
  shown are current. Ages are given as of AGES_AS_OF.
*/

export const AGES_AS_OF = "2026-11-01";

export type DriverFacts = {
  /** The number on the car this season. The reigning champion may run #1. */
  number: number;
  /** The flag they race under (some drivers hold two nationalities). */
  nationality: string;
  born: string;
  /** First season with a grand prix start. */
  debut: number;
  /** Drivers' championships, by year, through 2025 (results.ts adds this season's). */
  titles: number[];
  /** Grand prix wins (not sprints) through 2025 (results.ts adds this season's). */
  wins: number;
  /** One line a beginner can hold on to. Every claim in it is checked. */
  knownFor: string;
};

const facts: Record<string, DriverFacts> = {
  "Lando Norris": { number: 1, nationality: "British", born: "1999-11-13", debut: 2019, titles: [2025], wins: 11, knownFor: "The 2025 world champion, by two points, with seven wins that year." },
  "Oscar Piastri": { number: 81, nationality: "Australian", born: "2001-04-06", debut: 2023, titles: [], wins: 9, knownFor: "Won nine grands prix for McLaren across 2024 and 2025." },
  "George Russell": { number: 63, nationality: "British", born: "1998-02-15", debut: 2019, titles: [], wins: 5, knownFor: "Took his first win at the 2022 São Paulo Grand Prix." },
  "Kimi Antonelli": { number: 12, nationality: "Italian", born: "2006-08-25", debut: 2025, titles: [], wins: 0, knownFor: "Clinched the 2026 title aged 20, the youngest champion ever." },
  "Max Verstappen": { number: 3, nationality: "Dutch", born: "1997-09-30", debut: 2015, titles: [2021, 2022, 2023, 2024], wins: 71, knownFor: "The youngest grand prix winner ever, aged 18, in Spain in 2016." },
  "Isack Hadjar": { number: 6, nationality: "French", born: "2004-09-28", debut: 2025, titles: [], wins: 0, knownFor: "Took a podium in his first season, at the 2025 Dutch Grand Prix." },
  "Charles Leclerc": { number: 16, nationality: "Monégasque", born: "1997-10-16", debut: 2018, titles: [], wins: 8, knownFor: "Won his home race, the Monaco Grand Prix, in 2024." },
  "Lewis Hamilton": { number: 44, nationality: "British", born: "1985-01-07", debut: 2007, titles: [2008, 2014, 2015, 2017, 2018, 2019, 2020], wins: 105, knownFor: "The most wins ever, and seven titles, level with Michael Schumacher." },
  "Alex Albon": { number: 23, nationality: "Thai", born: "1996-03-23", debut: 2019, titles: [], wins: 0, knownFor: "The first Thai driver on an F1 podium, at the 2020 Tuscan Grand Prix." },
  "Carlos Sainz": { number: 55, nationality: "Spanish", born: "1994-09-01", debut: 2015, titles: [], wins: 4, knownFor: "Son of the two-time World Rally Champion, also called Carlos Sainz." },
  "Liam Lawson": { number: 30, nationality: "New Zealander", born: "2002-02-11", debut: 2023, titles: [], wins: 0, knownFor: "Promoted to Red Bull for 2025, then sent back after two races." },
  "Arvid Lindblad": { number: 41, nationality: "British", born: "2007-08-08", debut: 2026, titles: [], wins: 0, knownFor: "The youngest driver on the grid, and the youngest Formula 2 race winner ever." },
  "Fernando Alonso": { number: 14, nationality: "Spanish", born: "1981-07-29", debut: 2001, titles: [2005, 2006], wins: 32, knownFor: "Champion in 2005 and 2006, and the oldest driver on the grid." },
  "Lance Stroll": { number: 18, nationality: "Canadian", born: "1998-10-29", debut: 2017, titles: [], wins: 0, knownFor: "His father, Lawrence Stroll, owns the Aston Martin team." },
  "Oliver Bearman": { number: 87, nationality: "British", born: "2005-05-08", debut: 2024, titles: [], wins: 0, knownFor: "Made his debut aged 18, standing in for Carlos Sainz at Ferrari." },
  // number 50 is his own pick (born 05/05/2005); the FIA entry list for São Paulo makes it official
  "Rafael Câmara": { number: 50, nationality: "Brazilian", born: "2005-05-05", debut: 2026, titles: [], wins: 0, knownFor: "The 2025 Formula 3 champion, called up early when Haas dropped Esteban Ocon." },
  "Nico Hülkenberg": { number: 27, nationality: "German", born: "1987-08-19", debut: 2010, titles: [], wins: 0, knownFor: "Waited a record 239 starts for his first podium, at Silverstone in 2025." },
  "Gabriel Bortoleto": { number: 5, nationality: "Brazilian", born: "2004-10-14", debut: 2025, titles: [], wins: 0, knownFor: "Won Formula 3 in 2023 and Formula 2 in 2024, back to back." },
  "Pierre Gasly": { number: 10, nationality: "French", born: "1996-02-07", debut: 2017, titles: [], wins: 1, knownFor: "Won the 2020 Italian Grand Prix for AlphaTauri." },
  "Franco Colapinto": { number: 43, nationality: "Argentine", born: "2003-05-27", debut: 2024, titles: [], wins: 0, knownFor: "The first Argentine in F1 since 2001; 2026 is his first full season." },
  "Sergio Pérez": { number: 11, nationality: "Mexican", born: "1990-01-26", debut: 2011, titles: [], wins: 6, knownFor: "The most grand prix wins by a Mexican driver, six." },
  "Valtteri Bottas": { number: 77, nationality: "Finnish", born: "1989-08-28", debut: 2013, titles: [], wins: 10, knownFor: "Won ten grands prix as Lewis Hamilton’s teammate at Mercedes." },
};

/** Whole years old on AGES_AS_OF. */
export function ageOn(born: string, on = AGES_AS_OF) {
  const [by, bm, bd] = born.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

export type Driver = DriverFacts & {
  name: string;
  team: (typeof season.teams)[number];
  age: number;
  /** First grand prix start this season. */
  rookie: boolean;
};

/** Every driver on the grid, team by team, in the order of season.teams, with titles and wins to date. */
export const drivers: Driver[] = season.teams.flatMap((team) =>
  team.drivers.map((name) => {
    const f = facts[name];
    if (!f) throw new Error(`No facts for ${name}: add them to drivers.ts`);
    const titles = seasonChampions.drivers?.name === name ? [...f.titles, season.year] : f.titles;
    const wins = f.wins + (seasonWins[name] ?? 0);
    return { ...f, titles, wins, name, team, age: ageOn(f.born), rookie: f.debut === season.year };
  }),
);
