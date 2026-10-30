/*
  A simple race-strategy model for teaching, not prediction. Lap time is:

    base + compound pace + wear × laps on the tyre + a cliff once the tyre is spent
         − fuel burn (the car gets lighter every lap)

  Softer tyres start faster but wear quicker and hit the cliff sooner.
  Every pit stop costs a fixed amount of time in the pit lane.
*/

export type Compound = "soft" | "medium" | "hard";

export const RACE_LAPS = 57;
export const PIT_LOSS_S = 21;
const BASE_S = 91.5;
const FUEL_S_PER_LAP = 0.055;

export const COMPOUNDS: Record<Compound, { label: string; pace: number; wear: number; life: number }> = {
  soft: { label: "Soft", pace: 0, wear: 0.085, life: 16 },
  medium: { label: "Medium", pace: 0.45, wear: 0.05, life: 28 },
  hard: { label: "Hard", pace: 0.9, wear: 0.028, life: 42 },
};

export type Stint = { compound: Compound; laps: number };

/** Lap time on a given lap of the race, on a tyre that has done `age` laps. */
export function lapTime(compound: Compound, age: number, raceLap: number) {
  const c = COMPOUNDS[compound];
  const past = Math.max(0, age - c.life);
  return BASE_S + c.pace + c.wear * age + 0.45 * past ** 1.4 - FUEL_S_PER_LAP * raceLap;
}

export type RaceResult = {
  laps: { lap: number; time: number; compound: Compound; stint: number }[];
  total: number;
  stops: number;
  legal: boolean;
};

export function runRace(stints: Stint[]): RaceResult {
  const laps: RaceResult["laps"] = [];
  let lap = 1;
  stints.forEach((s, i) => {
    for (let age = 1; age <= s.laps && lap <= RACE_LAPS; age++, lap++) {
      laps.push({ lap, time: lapTime(s.compound, age, lap), compound: s.compound, stint: i });
    }
  });
  const stops = stints.length - 1;
  const total = laps.reduce((t, l) => t + l.time, 0) + stops * PIT_LOSS_S;
  // In a dry race, every driver must use at least two different compounds.
  const legal = new Set(stints.map((s) => s.compound)).size >= 2;
  return { laps, total, stops, legal };
}

/** The fastest legal strategy with one or two stops, for comparison. */
export function bestStrategy(): { stints: Stint[]; total: number } {
  const all: Compound[] = ["soft", "medium", "hard"];
  let best = { stints: [] as Stint[], total: Infinity };
  const consider = (stints: Stint[]) => {
    const r = runRace(stints);
    if (r.legal && r.total < best.total) best = { stints, total: r.total };
  };
  for (const a of all)
    for (const b of all) {
      for (let p = 5; p < RACE_LAPS - 4; p++) consider([{ compound: a, laps: p }, { compound: b, laps: RACE_LAPS - p }]);
      for (const c of all)
        for (let p1 = 5; p1 < RACE_LAPS - 10; p1++)
          for (let p2 = p1 + 5; p2 < RACE_LAPS - 4; p2++)
            consider([
              { compound: a, laps: p1 },
              { compound: b, laps: p2 - p1 },
              { compound: c, laps: RACE_LAPS - p2 },
            ]);
    }
  return best;
}

/** Converts pit laps (the lap a driver comes in at the end of) into stints. */
export function stintsFrom(compounds: Compound[], pitLaps: number[]): Stint[] {
  const edges = [0, ...pitLaps, RACE_LAPS];
  return compounds.map((compound, i) => ({ compound, laps: edges[i + 1] - edges[i] }));
}
