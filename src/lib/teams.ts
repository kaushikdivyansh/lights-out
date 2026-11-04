import { season, type Team } from "./season";
import { teamColor } from "./color";
import { seasonChampions, seasonTeamWins } from "./results";

/*
  Where each team on the grid came from. Most teams have raced under several
  names: the factory, staff and entry carry on while the owner and name change.
  Counting by factory, Mercedes started out as Tyrrell in 1970 and Aston Martin
  as Jordan in 1991.

  The histories below are written down through the end of STATS_THROUGH; `grid`
  adds this season's wins and any title already won from results.ts. The
  roster, principals and power units live in season.ts.
*/

/** The last season the hand-checked histories below cover. */
export const STATS_THROUGH = 2025;

/** One name the team raced under, oldest first. `to` is inclusive. */
export type Era = { name: string; from: number; to: number };

export type TeamHistory = {
  /** Livery colour as CSS (a light-dark() pair, see color.ts), for swatches and bars only (never behind text). */
  color: string;
  base: string;
  lineage: Era[];
  /** Constructors' championships, with the name the team raced under that year. */
  constructorTitles: { year: number; as: string }[];
  /** Drivers' championships won in this team's car. */
  driverTitles: { year: number; driver: string; as: string }[];
  /** Grand prix wins, by the name they were won under. */
  wins: { as: string; count: number }[];
  /** A few plain sentences: who they are and what they're known for. RichText markers allowed. */
  story: string;
};

export type GridTeam = Team & TeamHistory & { since: number; formerly: string[] };

export function sum(list: { count: number }[]) {
  return list.reduce((n, w) => n + w.count, 0);
}

/** The current name's share of a team's record, and what came before it. */
export function split<T extends { as: string }>(team: GridTeam, items: T[]) {
  const now = items.filter((i) => i.as === team.name);
  return { now, before: items.filter((i) => i.as !== team.name) };
}

const titles = (as: string, ...years: number[]) => years.map((year) => ({ year, as }));
const champs = (as: string, driver: string, ...years: number[]) => years.map((year) => ({ year, driver, as }));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const NOW = season.year;

/*
  Sources: the teams' Wikipedia histories and formula1.com results, checked in
  November 2026. Win counts here stop at the end of 2025; this season's are
  added from results.ts.
  Where an official constructor name differs from the entry name (Renault in
  2011, Sauber in 2018) the constructor name is used.
*/
const HISTORIES: Record<(typeof season.teams)[number]["slug"], TeamHistory> = {
  mclaren: {
    color: teamColor("#ff8000"),
    base: "Woking, England",
    lineage: [{ name: "McLaren", from: 1966, to: NOW }],
    constructorTitles: titles("McLaren", 1974, 1984, 1985, 1988, 1989, 1990, 1991, 1998, 2024, 2025),
    driverTitles: [
      ...champs("McLaren", "Emerson Fittipaldi", 1974),
      ...champs("McLaren", "James Hunt", 1976),
      ...champs("McLaren", "Niki Lauda", 1984),
      ...champs("McLaren", "Alain Prost", 1985, 1986, 1989),
      ...champs("McLaren", "Ayrton Senna", 1988, 1990, 1991),
      ...champs("McLaren", "Mika Häkkinen", 1998, 1999),
      ...champs("McLaren", "Lewis Hamilton", 2008),
      ...champs("McLaren", "Lando Norris", 2025),
    ],
    wins: [{ as: "McLaren", count: 203 }],
    story:
      "Founded by the New Zealand driver Bruce McLaren and racing since 1966. In 1988 its drivers, Ayrton Senna and Alain Prost, won 15 of the 16 races, then fell out. It then went 26 years without a constructors’ title, from 1998 until it won in 2024 and again in 2025. In 2025 Lando Norris won the drivers’ title by two points.",
  },
  mercedes: {
    color: teamColor("#27f4d2"),
    base: "Brackley, England",
    lineage: [
      { name: "Tyrrell", from: 1970, to: 1998 },
      { name: "BAR", from: 1999, to: 2005 },
      { name: "Honda", from: 2006, to: 2008 },
      { name: "Brawn", from: 2009, to: 2009 },
      { name: "Mercedes", from: 2010, to: NOW },
    ],
    constructorTitles: [...titles("Tyrrell", 1971), ...titles("Brawn", 2009), ...titles("Mercedes", ...range(2014, 2021))],
    driverTitles: [
      ...champs("Tyrrell", "Jackie Stewart", 1971, 1973),
      ...champs("Brawn", "Jenson Button", 2009),
      ...champs("Mercedes", "Lewis Hamilton", 2014, 2015, 2017, 2018, 2019, 2020),
      ...champs("Mercedes", "Nico Rosberg", 2016),
    ],
    wins: [
      { as: "Tyrrell", count: 23 },
      { as: "Honda", count: 1 },
      { as: "Brawn", count: 8 },
      { as: "Mercedes", count: 122 },
    ],
    story:
      "It began as Tyrrell in 1970, then became BAR and Honda. When Honda pulled out, the team’s bosses bought it, renamed it Brawn and won both titles in its only season, 2009. Mercedes took over and won eight constructors’ titles in a row (2014 to 2021), most of them with Lewis Hamilton. In 2026, Kimi Antonelli became the youngest world champion ever, aged 20.",
  },
  "red-bull": {
    color: teamColor("#3671c6"),
    base: "Milton Keynes, England",
    lineage: [
      { name: "Stewart", from: 1997, to: 1999 },
      { name: "Jaguar", from: 2000, to: 2004 },
      { name: "Red Bull", from: 2005, to: NOW },
    ],
    constructorTitles: titles("Red Bull", 2010, 2011, 2012, 2013, 2022, 2023),
    driverTitles: [...champs("Red Bull", "Sebastian Vettel", 2010, 2011, 2012, 2013), ...champs("Red Bull", "Max Verstappen", 2021, 2022, 2023, 2024)],
    wins: [
      { as: "Stewart", count: 1 },
      { as: "Red Bull", count: 130 },
    ],
    story:
      "Three-time champion Jackie Stewart started it in 1997. Ford renamed it Jaguar, and in 2004 the drinks company Red Bull bought it. It won four titles in a row with Sebastian Vettel (2010 to 2013) and four more with Max Verstappen (2021 to 2024). Its long-time boss, Christian Horner, left in 2025, and from 2026 it builds its own engines with Ford.",
  },
  ferrari: {
    color: teamColor("#e8002d"),
    base: "Maranello, Italy",
    lineage: [{ name: "Ferrari", from: 1950, to: NOW }],
    constructorTitles: titles("Ferrari", 1961, 1964, 1975, 1976, 1977, 1979, 1982, 1983, 1999, 2000, 2001, 2002, 2003, 2004, 2007, 2008),
    driverTitles: [
      ...champs("Ferrari", "Alberto Ascari", 1952, 1953),
      ...champs("Ferrari", "Juan Manuel Fangio", 1956),
      ...champs("Ferrari", "Mike Hawthorn", 1958),
      ...champs("Ferrari", "Phil Hill", 1961),
      ...champs("Ferrari", "John Surtees", 1964),
      ...champs("Ferrari", "Niki Lauda", 1975, 1977),
      ...champs("Ferrari", "Jody Scheckter", 1979),
      ...champs("Ferrari", "Michael Schumacher", 2000, 2001, 2002, 2003, 2004),
      ...champs("Ferrari", "Kimi Räikkönen", 2007),
    ],
    wins: [{ as: "Ferrari", count: 248 }],
    story:
      "The only team to have raced in every season of the championship, with more titles and wins than any other. Its fans, the tifosi, turn every Italian race red. Michael Schumacher won five titles in a row here (2000 to 2004), but Ferrari hasn’t been champion since 2008. Lewis Hamilton, a seven-time champion, joined in 2025.",
  },
  williams: {
    color: teamColor("#1868db"),
    base: "Grove, England",
    lineage: [{ name: "Williams", from: 1977, to: NOW }],
    constructorTitles: titles("Williams", 1980, 1981, 1986, 1987, 1992, 1993, 1994, 1996, 1997),
    driverTitles: [
      ...champs("Williams", "Alan Jones", 1980),
      ...champs("Williams", "Keke Rosberg", 1982),
      ...champs("Williams", "Nelson Piquet", 1987),
      ...champs("Williams", "Nigel Mansell", 1992),
      ...champs("Williams", "Alain Prost", 1993),
      ...champs("Williams", "Damon Hill", 1996),
      ...champs("Williams", "Jacques Villeneuve", 1997),
    ],
    wins: [{ as: "Williams", count: 114 }],
    story:
      "Founded by Frank Williams and the engineer Patrick Head in 1977, and still in its factory at Grove. In the 1980s and 90s it was the team to beat, with nine constructors’ titles and seven different drivers’ champions. The Williams family sold it in 2020. It hasn’t won a race since 2012, but fifth place in 2025 was its best finish since 2017.",
  },
  "racing-bulls": {
    color: teamColor("#6c98ff"),
    base: "Faenza, Italy",
    lineage: [
      { name: "Minardi", from: 1985, to: 2005 },
      { name: "Toro Rosso", from: 2006, to: 2019 },
      { name: "AlphaTauri", from: 2020, to: 2023 },
      { name: "RB", from: 2024, to: 2024 },
      { name: "Racing Bulls", from: 2025, to: NOW },
    ],
    constructorTitles: [],
    driverTitles: [],
    wins: [
      { as: "Toro Rosso", count: 1 },
      { as: "AlphaTauri", count: 1 },
    ],
    story:
      "Red Bull’s second team, where it tries out its young drivers. It began as Minardi, a small Italian team that never won a race in 21 seasons. Red Bull bought it in 2005. Sebastian Vettel won here in 2008, aged 21, and Pierre Gasly in 2020, both at Monza. Drivers often swap between the two Red Bull teams, sometimes mid-season.",
  },
  "aston-martin": {
    color: teamColor("#229971"),
    base: "Silverstone, England",
    lineage: [
      { name: "Jordan", from: 1991, to: 2005 },
      { name: "Midland", from: 2006, to: 2006 },
      { name: "Spyker", from: 2007, to: 2007 },
      { name: "Force India", from: 2008, to: 2018 },
      { name: "Racing Point", from: 2019, to: 2020 },
      { name: "Aston Martin", from: 2021, to: NOW },
    ],
    constructorTitles: [],
    driverTitles: [],
    wins: [
      { as: "Jordan", count: 4 },
      { as: "Racing Point", count: 1 },
    ],
    story:
      "It started life in 1991 as Jordan, the upstart that gave Michael Schumacher his first race. Four names later, the billionaire Lawrence Stroll, whose son Lance drives for the team, renamed it Aston Martin in 2021. For 2026 it is Honda’s works team, run by the car designer Adrian Newey.",
  },
  haas: {
    color: teamColor("#b6babd"),
    base: "Kannapolis, USA",
    lineage: [{ name: "Haas", from: 2016, to: NOW }],
    constructorTitles: [],
    driverTitles: [],
    wins: [],
    story:
      "An American team owned by Gene Haas, who runs a machine-tool company and a NASCAR team. It arrived in 2016, scored points in its first race, and works closely with Ferrari, buying its engine and other parts. Since late 2024 it has also worked with Toyota. It hasn’t won a race yet.",
  },
  audi: {
    color: teamColor("#f50537"),
    base: "Hinwil, Switzerland",
    lineage: [
      { name: "Sauber", from: 1993, to: 2005 },
      { name: "BMW Sauber", from: 2006, to: 2009 },
      { name: "Sauber", from: 2010, to: 2018 },
      { name: "Alfa Romeo", from: 2019, to: 2023 },
      { name: "Kick Sauber", from: 2024, to: 2025 },
      { name: "Audi", from: 2026, to: NOW },
    ],
    constructorTitles: [],
    driverTitles: [],
    wins: [{ as: "BMW Sauber", count: 1 }],
    story:
      "Peter Sauber’s Swiss team has raced since 1993. As BMW Sauber it won one race, in Canada in 2008, then went back to being Sauber before stints as Alfa Romeo and Kick Sauber. The carmaker Audi bought it, and 2026 is its first season as a works team with its own engine.",
  },
  alpine: {
    color: teamColor("#0093cc"),
    base: "Enstone, England",
    lineage: [
      { name: "Toleman", from: 1981, to: 1985 },
      { name: "Benetton", from: 1986, to: 2001 },
      { name: "Renault", from: 2002, to: 2011 },
      { name: "Lotus", from: 2012, to: 2015 },
      { name: "Renault", from: 2016, to: 2020 },
      { name: "Alpine", from: 2021, to: NOW },
    ],
    constructorTitles: [...titles("Benetton", 1995), ...titles("Renault", 2005, 2006)],
    driverTitles: [...champs("Benetton", "Michael Schumacher", 1994, 1995), ...champs("Renault", "Fernando Alonso", 2005, 2006)],
    wins: [
      { as: "Benetton", count: 27 },
      { as: "Renault", count: 20 },
      { as: "Lotus", count: 2 },
      { as: "Alpine", count: 1 },
    ],
    story:
      "The Enstone factory has raced under five names. As Toleman it gave Ayrton Senna his start; as Benetton it won Michael Schumacher his first two titles; as Renault it made Fernando Alonso champion twice. Since 2021 it has raced as Alpine, Renault’s sports-car brand, and for 2026 it uses Mercedes engines.",
  },
  cadillac: {
    color: teamColor("#8c9196"),
    base: "Fishers, USA",
    lineage: [{ name: "Cadillac", from: 2026, to: NOW }],
    constructorTitles: [],
    driverTitles: [],
    wins: [],
    story:
      "The newest team, and the first new one since Haas in 2016. It is backed by General Motors and the investment group TWG, and races Ferrari engines until GM’s own is ready, planned for 2029. Its drivers are two old hands with 16 grand prix wins between them, Sergio Pérez and Valtteri Bottas.",
  },
};

/** This season's wins and titles won, added to a team's history under its current name. */
function withSeason(t: Team, h: TeamHistory): TeamHistory {
  const won = seasonTeamWins[t.slug] ?? 0;
  const wins = h.wins.some((w) => w.as === t.name)
    ? h.wins.map((w) => (w.as === t.name ? { ...w, count: w.count + won } : w))
    : won
      ? [...h.wins, { as: t.name, count: won }]
      : h.wins;
  const champ = seasonChampions.drivers;
  return {
    ...h,
    wins,
    constructorTitles: seasonChampions.constructors === t.slug ? [...h.constructorTitles, { year: NOW, as: t.name }] : h.constructorTitles,
    driverTitles: champ?.team === t.slug ? [...h.driverTitles, { year: NOW, driver: champ.name, as: t.name }] : h.driverTitles,
  };
}

/** The 2026 grid, in season.ts order, with each team's history to date attached. */
export const grid: GridTeam[] = season.teams.map((t) => {
  const h = withSeason(t, HISTORIES[t.slug]);
  return {
    ...t,
    ...h,
    since: h.lineage[0].from,
    // each earlier name once, in order (Alpine was Renault twice)
    formerly: [...new Set(h.lineage.slice(0, -1).map((e) => e.name))],
  };
});
