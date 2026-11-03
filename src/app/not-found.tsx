import Link from "next/link";
import { chapters, parts } from "@/lib/chapters";

/** A broken or mistyped link: say so, then offer the way back in, every chapter by part. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">404</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">No page here</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          The link may be old or mistyped. Every chapter is below, or look a word up in the{" "}
          <Link href="/glossary" className="font-medium text-ink underline decoration-line-strong underline-offset-4">
            glossary
          </Link>
          .
        </p>
      </header>
      <div className="grid gap-10 border-t border-line py-12 sm:grid-cols-3">
        {parts.map((part) => (
          <section key={part.id} aria-labelledby={`nf-${part.id}`}>
            <h2 id={`nf-${part.id}`} className="label">
              {part.title}
            </h2>
            <ol className="mt-3">
              {chapters
                .filter((c) => c.part === part.id)
                .map((c) => (
                  <li key={c.slug}>
                    <Link href={`/${c.slug}`} className="flex min-h-11 items-baseline gap-3 py-2 text-ink-2 transition-colors hover:text-ink">
                      <span className="label tnum">{c.number}</span>
                      {c.title}
                    </Link>
                  </li>
                ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
