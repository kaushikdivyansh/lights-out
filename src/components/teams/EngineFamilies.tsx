import { season } from "@/lib/season";
import { grid } from "@/lib/teams";

/*
  Who builds whose engine. Each power-unit maker has one works team (its own,
  or the one it is officially paired with); the rest are customers that buy the
  same engine.
*/

/** The team each maker builds its engine with. */
const WORKS: Record<(typeof season.powerUnits)[number], string> = {
  Mercedes: "mercedes",
  Ferrari: "ferrari",
  Honda: "aston-martin",
  "Red Bull Ford": "red-bull",
  Audi: "audi",
};

export function EngineFamilies() {
  const families = season.powerUnits
    .map((pu) => ({ pu, teams: grid.filter((t) => t.powerUnit === pu) }))
    .sort((a, b) => b.teams.length - a.teams.length);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      {/* five across only from 72rem: at 64rem a fifth of the width wrapped "Racing Bulls" beside its Customer tag */}
      <ul className="cells grid sm:grid-cols-2 lg:grid-cols-3 min-[72rem]:grid-cols-5">
        {families.map(({ pu, teams }) => (
          <li key={pu} className="flex flex-col gap-4 bg-surface p-5">
            <div>
              <h3 className="text-lg font-semibold tracking-[-0.015em]">{pu}</h3>
              <p className="mt-1 text-sm text-ink-3">
                {teams.length} {teams.length === 1 ? "team" : "teams"}
              </p>
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              {[...teams]
                .sort((a, b) => Number(b.slug === WORKS[pu]) - Number(a.slug === WORKS[pu]))
                .map((t) => (
                  <li key={t.slug} className="flex items-center gap-2.5">
                    <span aria-hidden className="h-4 w-1.5 shrink-0 rounded-full ring-1 ring-line-strong" style={{ background: t.color }} />
                    <span>{t.name}</span>
                    <span className="label ml-auto">{t.slug === WORKS[pu] ? "Works" : "Customer"}</span>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
