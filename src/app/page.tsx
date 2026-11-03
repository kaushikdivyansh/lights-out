import Link from "next/link";
import { chapters, parts } from "@/lib/chapters";

const first = chapters[0];

// The rendered car (blender/render_frames.py --hero), one version per theme so
// its background matches the page. CSS shows the one for the theme in effect.
const hero = (theme: "light" | "dark") => `/car/hero/${theme}/sm/hero.webp 1200w, /car/hero/${theme}/lg/hero.webp 2400w`;

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="pt-16 pb-12 sm:pt-24">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="label">A visual guide for complete beginners</p>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] font-semibold tracking-[-0.02em] sm:text-7xl">
              Formula 1, explained from zero.
            </h1>
          </div>
          <div className="max-w-sm lg:pb-2">
            <p className="text-lg leading-relaxed text-pretty text-ink-2">
              No jargon you aren’t taught first. Small, moving graphics that show you what the commentators are talking
              about, one idea at a time.
            </p>
            <Link
              href={`/${first.slug}`}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-bg transition-transform duration-150 ease-out active:scale-[0.97]"
            >
              Start with {first.title.toLowerCase()}
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
        <div
          className="mt-6 -mx-4 sm:-mx-6"
          style={{ maskImage: "linear-gradient(to right, transparent, #000 10%, #000 90%, transparent)" }}
        >
          {(["light", "dark"] as const).map((theme) => (
            // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebPs, no optimisation needed
            <img
              key={theme}
              src={`/car/hero/${theme}/lg/hero.webp`}
              srcSet={hero(theme)}
              sizes="(min-width: 1152px) 1152px, 100vw"
              width={2400}
              height={1000}
              fetchPriority="high"
              alt="A 2026 Formula 1 car"
              // on a phone, crop the empty studio either side so the car is bigger
              className={`${theme === "light" ? "when-light" : "when-dark"} aspect-video h-auto w-full object-cover object-[55%_50%] align-top sm:aspect-[12/5]`}
            />
          ))}
        </div>
      </section>

      {parts.map((part) => {
        const list = chapters.filter((c) => c.part === part.id);
        return (
          <section key={part.id} aria-labelledby={`part-${part.id}`} className="border-t border-line py-16">
            <div className="max-w-xl">
              <p className="label">
                Part {parts.indexOf(part) + 1} · Chapters {list[0].number}–{list.at(-1)!.number}
              </p>
              <h2 id={`part-${part.id}`} className="mt-3 font-display text-3xl font-semibold tracking-[-0.01em]">
                {part.title}
              </h2>
              <p className="mt-3 leading-relaxed text-pretty text-ink-2">{part.blurb}</p>
            </div>
            <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-surface">
              <ol className={`cells grid sm:grid-cols-2 ${list.length % 4 === 0 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
                {list.map((c) => {
                  const inner = (
                    <>
                      <span className="flex items-center justify-between">
                        <span className="label tnum">{c.number}</span>
                        {!c.ready && <span className="label rounded-full border border-line px-2 py-1">Soon</span>}
                        {c.ready && (
                          <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink">
                            →
                          </span>
                        )}
                      </span>
                      <span className={`mt-10 text-xl font-semibold tracking-[-0.02em] ${c.ready ? "" : "text-ink-3"}`}>{c.title}</span>
                      <span className="mt-2 text-sm leading-relaxed text-pretty text-ink-3">{c.blurb}</span>
                    </>
                  );
                  return (
                    <li key={c.slug} className="bg-surface">
                      {c.ready ? (
                        <Link href={`/${c.slug}`} className="group flex h-full flex-col p-5 transition-colors hover:bg-surface-2">
                          {inner}
                        </Link>
                      ) : (
                        <div className="flex h-full flex-col p-5">{inner}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
        );
      })}
    </div>
  );
}
