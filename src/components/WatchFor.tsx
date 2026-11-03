import { RichText } from "./RichText";

/** "What to watch for on race day": the end of every chapter, as many tips as it needs. Items use RichText markers. */
export function WatchFor({ items }: { items: string[] }) {
  return (
    <section aria-labelledby="watch-for" className="border-t border-line py-16">
      <h2 id="watch-for" className="font-display text-3xl font-semibold tracking-[-0.01em]">
        What to watch for on race day
      </h2>
      <ul className="mt-6 max-w-2xl divide-y divide-line">
        {items.map((item, i) => (
          <li key={i} className="py-4 leading-relaxed text-pretty text-ink-2">
            <RichText text={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
