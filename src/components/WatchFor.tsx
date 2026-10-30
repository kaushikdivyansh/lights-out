import { RichText } from "./RichText";

/** "What to watch for on race day": the end of every chapter. Items use RichText markers. */
export function WatchFor({ items }: { items: string[] }) {
  return (
    <section aria-labelledby="watch-for" className="border-t border-line py-16">
      <p className="label">On race day</p>
      <h2 id="watch-for" className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
        What to watch for
      </h2>
      <ol className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
        {items.map((item, i) => (
          <li key={i} className="flex flex-col gap-4 bg-surface p-5">
            <span className="label tnum">{String(i + 1).padStart(2, "0")}</span>
            <p className="leading-relaxed text-pretty text-ink-2">
              <RichText text={item} />
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
