/*
  The 2026 season so far. Career titles, wins and poles elsewhere are written
  down through the end of 2025 and checked by hand; the current season is added
  from here, so after a race weekend this is the one file to update.

  From the Jolpica F1 API (api.jolpi.ca/ergast/f1/2026): race winners from
  results/1, pole sitters from qualifying/1, standings after the latest round.
  Wins are grands prix only; sprints don't count.
*/

export const RESULTS_THROUGH = {
  round: 19,
  grandPrix: "Mexico City Grand Prix",
  /** Race day, YYYY-MM-DD. */
  date: "2026-11-01",
};

/** How the pages say how current the numbers are: "after the Mexico City Grand Prix". */
export const statsAsOf = `after the ${RESULTS_THROUGH.grandPrix}`;

/** The same, short enough for a chart label: "After the Mexico City GP". */
export const statsAsOfShort = `After the ${RESULTS_THROUGH.grandPrix.replace("Grand Prix", "GP")}`;

/** Grand prix wins this season, by driver. */
export const seasonWins: Record<string, number> = {
  "Kimi Antonelli": 9,
  "George Russell": 3,
  "Max Verstappen": 3,
  "Lando Norris": 2,
  "Lewis Hamilton": 1,
  "Charles Leclerc": 1,
};

/** Pole positions this season, by driver. */
export const seasonPoles: Record<string, number> = {
  "Kimi Antonelli": 7,
  "George Russell": 5,
  "Lando Norris": 3,
  "Max Verstappen": 2,
  "Pierre Gasly": 1,
  "Lewis Hamilton": 1,
};

/** Grand prix wins this season, by team slug. */
export const seasonTeamWins: Record<string, number> = {
  mercedes: 12,
  "red-bull": 3,
  mclaren: 2,
  ferrari: 2,
};

/**
 * This season's champions once a title can no longer be lost, else null.
 * Antonelli led Verstappen by 119 points after Mexico with 100 left to win.
 * Mercedes led Ferrari by 126 with 172 left, so that title is still open.
 */
export const seasonChampions: {
  drivers: { name: string; team: string } | null;
  /** A team slug. */
  constructors: string | null;
} = {
  drivers: { name: "Kimi Antonelli", team: "mercedes" },
  constructors: null,
};
