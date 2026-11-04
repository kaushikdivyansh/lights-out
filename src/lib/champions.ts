import { season } from "./season";
import { seasonChampions, seasonPoles, seasonWins } from "./results";

/*
  Every Formula One world drivers' champion from 1950, and the records, through
  the end of 2025. From Wikipedia's "List of Formula One World Drivers'
  Champions" as of 31 Dec 2025 (oldid 1330433594), with 2025 confirmed by the
  FIA, and records from "List of Formula One driver records" pinned to just
  after the 2025 Abu Dhabi GP, then brought up to date from results.ts. `team`
  is the chassis the title was won in.
*/

export type Title = { year: number; driver: string; team: string };

// [year, driver, team]
const raw: [number, string, string][] = [
  [1950, "Giuseppe Farina", "Alfa Romeo"],
  [1951, "Juan Manuel Fangio", "Alfa Romeo"],
  [1952, "Alberto Ascari", "Ferrari"],
  [1953, "Alberto Ascari", "Ferrari"],
  [1954, "Juan Manuel Fangio", "Maserati and Mercedes"],
  [1955, "Juan Manuel Fangio", "Mercedes"],
  [1956, "Juan Manuel Fangio", "Ferrari"],
  [1957, "Juan Manuel Fangio", "Maserati"],
  [1958, "Mike Hawthorn", "Ferrari"],
  [1959, "Jack Brabham", "Cooper"],
  [1960, "Jack Brabham", "Cooper"],
  [1961, "Phil Hill", "Ferrari"],
  [1962, "Graham Hill", "BRM"],
  [1963, "Jim Clark", "Lotus"],
  [1964, "John Surtees", "Ferrari"],
  [1965, "Jim Clark", "Lotus"],
  [1966, "Jack Brabham", "Brabham"],
  [1967, "Denny Hulme", "Brabham"],
  [1968, "Graham Hill", "Lotus"],
  [1969, "Jackie Stewart", "Matra"],
  [1970, "Jochen Rindt", "Lotus"],
  [1971, "Jackie Stewart", "Tyrrell"],
  [1972, "Emerson Fittipaldi", "Lotus"],
  [1973, "Jackie Stewart", "Tyrrell"],
  [1974, "Emerson Fittipaldi", "McLaren"],
  [1975, "Niki Lauda", "Ferrari"],
  [1976, "James Hunt", "McLaren"],
  [1977, "Niki Lauda", "Ferrari"],
  [1978, "Mario Andretti", "Lotus"],
  [1979, "Jody Scheckter", "Ferrari"],
  [1980, "Alan Jones", "Williams"],
  [1981, "Nelson Piquet", "Brabham"],
  [1982, "Keke Rosberg", "Williams"],
  [1983, "Nelson Piquet", "Brabham"],
  [1984, "Niki Lauda", "McLaren"],
  [1985, "Alain Prost", "McLaren"],
  [1986, "Alain Prost", "McLaren"],
  [1987, "Nelson Piquet", "Williams"],
  [1988, "Ayrton Senna", "McLaren"],
  [1989, "Alain Prost", "McLaren"],
  [1990, "Ayrton Senna", "McLaren"],
  [1991, "Ayrton Senna", "McLaren"],
  [1992, "Nigel Mansell", "Williams"],
  [1993, "Alain Prost", "Williams"],
  [1994, "Michael Schumacher", "Benetton"],
  [1995, "Michael Schumacher", "Benetton"],
  [1996, "Damon Hill", "Williams"],
  [1997, "Jacques Villeneuve", "Williams"],
  [1998, "Mika Häkkinen", "McLaren"],
  [1999, "Mika Häkkinen", "McLaren"],
  [2000, "Michael Schumacher", "Ferrari"],
  [2001, "Michael Schumacher", "Ferrari"],
  [2002, "Michael Schumacher", "Ferrari"],
  [2003, "Michael Schumacher", "Ferrari"],
  [2004, "Michael Schumacher", "Ferrari"],
  [2005, "Fernando Alonso", "Renault"],
  [2006, "Fernando Alonso", "Renault"],
  [2007, "Kimi Räikkönen", "Ferrari"],
  [2008, "Lewis Hamilton", "McLaren"],
  [2009, "Jenson Button", "Brawn"],
  [2010, "Sebastian Vettel", "Red Bull"],
  [2011, "Sebastian Vettel", "Red Bull"],
  [2012, "Sebastian Vettel", "Red Bull"],
  [2013, "Sebastian Vettel", "Red Bull"],
  [2014, "Lewis Hamilton", "Mercedes"],
  [2015, "Lewis Hamilton", "Mercedes"],
  [2016, "Nico Rosberg", "Mercedes"],
  [2017, "Lewis Hamilton", "Mercedes"],
  [2018, "Lewis Hamilton", "Mercedes"],
  [2019, "Lewis Hamilton", "Mercedes"],
  [2020, "Lewis Hamilton", "Mercedes"],
  [2021, "Max Verstappen", "Red Bull"],
  [2022, "Max Verstappen", "Red Bull"],
  [2023, "Max Verstappen", "Red Bull"],
  [2024, "Max Verstappen", "Red Bull"],
  [2025, "Lando Norris", "McLaren"],
];

const settled = seasonChampions.drivers;
const teamName = (slug: string) => season.teams.find((t) => t.slug === slug)!.name;

/** Every title, with this season's once it can no longer be lost. */
export const titles: Title[] = [
  ...raw.map(([year, driver, team]) => ({ year, driver, team })),
  ...(settled ? [{ year: season.year, driver: settled.name, team: teamName(settled.team) }] : []),
];

/** The last season with a champion. */
export const CHAMPIONS_THROUGH = titles[titles.length - 1].year;

/** Champions with more than one title, most first (ties in the order they reached it). */
export const multiChampions = [...new Set(titles.map((t) => t.driver))]
  .map((driver) => ({ driver, years: titles.filter((t) => t.driver === driver).map((t) => t.year) }))
  .filter((c) => c.years.length > 1)
  .sort((a, b) => b.years.length - a.years.length || a.years[a.years.length - 1] - b.years[b.years.length - 1]);

/**
 * How a champion is named in a small space: the surname, with an initial where
 * two champions share one (Phil, Graham and Damon Hill; Keke and Nico Rosberg).
 */
export function shortName(driver: string) {
  const last = driver.split(" ").at(-1)!;
  const shared = new Set(titles.map((t) => t.driver).filter((d) => d !== driver && d.split(" ").at(-1) === last));
  return shared.size ? `${driver[0]}. ${last}` : last;
}

/*
  Records to date. Hamilton's wins and poles are his totals at the end of 2025
  (105 and 104) plus this season's. Antonelli clinched the 2026 title at the
  Mexico City GP on 1 November 2026, aged 20, taking the youngest-champion
  record from Sebastian Vettel (23, in 2010).
*/
export const records = [
  { label: "Most titles", value: "7", who: "Michael Schumacher and Lewis Hamilton" },
  { label: "Most wins", value: String(105 + (seasonWins["Lewis Hamilton"] ?? 0)), who: "Lewis Hamilton" },
  { label: "Most pole positions", value: String(104 + (seasonPoles["Lewis Hamilton"] ?? 0)), who: "Lewis Hamilton" },
  { label: "Youngest race winner", value: "18 years", who: "Max Verstappen, 2016 Spanish GP" },
  { label: "Youngest champion", value: "20 years", who: "Kimi Antonelli, 2026" },
  { label: "Oldest champion", value: "46 years", who: "Juan Manuel Fangio, 1957" },
];
