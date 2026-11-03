/*
  What the timing screen does with sectors: each driver's three sector times,
  coloured purple for the fastest anyone has done, green for their own best and
  yellow when slower. The times are made up, and the card says so.
*/

const COLOURS = {
  purple: { swatch: "oklch(0.55 0.2 300)", label: "Fastest of anyone" },
  green: { swatch: "var(--throttle)", label: "Their own best" },
  yellow: { swatch: "var(--coast)", label: "Slower than their best" },
} as const;
type Colour = keyof typeof COLOURS;

const ROWS: { pos: number; driver: string; sectors: [string, Colour][] }[] = [
  { pos: 1, driver: "Driver A", sectors: [["29.812", "purple"], ["41.304", "green"], ["27.951", "yellow"]] },
  { pos: 2, driver: "Driver B", sectors: [["29.903", "green"], ["41.188", "purple"], ["28.011", "yellow"]] },
  { pos: 3, driver: "Driver C", sectors: [["30.044", "yellow"], ["41.390", "green"], ["27.886", "purple"]] },
];

export function TimingSectors() {
  return (
    <div className="max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface">
      <p className="border-b border-line px-4 py-3 text-xs text-ink-3">An example timing screen, with made-up times.</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left">
            <th scope="col" className="label px-4 py-2 font-normal">
              Pos
            </th>
            <th scope="col" className="label py-2 font-normal">
              Driver
            </th>
            {[1, 2, 3].map((n) => (
              <th key={n} scope="col" className="label px-2 py-2 text-right font-normal sm:px-4">
                S{n}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.pos} className="border-t border-line">
              <td className="px-4 py-2.5 font-mono text-xs text-ink-3 tnum">P{r.pos}</td>
              <td className="py-2.5">{r.driver}</td>
              {r.sectors.map(([time, c], k) => (
                <td key={k} className="px-2 py-2.5 text-right sm:px-4">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tnum">
                    <span aria-hidden className="size-2 rounded-full" style={{ background: COLOURS[c].swatch }} />
                    {time}
                    <span className="sr-only"> ({COLOURS[c].label.toLowerCase()})</span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line px-4 py-3 text-xs text-ink-2">
        {(Object.keys(COLOURS) as Colour[]).map((c) => (
          <li key={c} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ background: COLOURS[c].swatch }} />
            {c[0].toUpperCase() + c.slice(1)}: {COLOURS[c].label.toLowerCase()}
          </li>
        ))}
      </ul>
    </div>
  );
}
