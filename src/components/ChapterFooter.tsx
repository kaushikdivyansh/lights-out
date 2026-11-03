import Link from "next/link";
import { nextChapter, nextReadyChapter } from "@/lib/chapters";

/** "Up next" at the end of a chapter, linked once that chapter exists. If it
    doesn't yet, the reader is pointed on to the next one that does. */
export function ChapterFooter({ slug }: { slug: string }) {
  const next = nextChapter(slug);
  const meanwhile = next && !next.ready ? nextReadyChapter(slug) : undefined;
  return (
    <nav aria-label="Next chapter" className="border-t border-line py-16">
      {next && (
        <>
          <p className="label">Up next · Chapter {next.number}</p>
          {next.ready ? (
            <Link href={`/${next.slug}`} className="group mt-3 inline-flex items-baseline gap-2 font-display text-2xl font-semibold tracking-[-0.01em]">
              {next.title}
              <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5">
                →
              </span>
            </Link>
          ) : (
            <p className="mt-3 font-display text-2xl font-semibold tracking-[-0.01em] text-ink-3">{next.title} · coming soon</p>
          )}
          {meanwhile && (
            <p className="mt-3 text-ink-2">
              Until then, carry on with{" "}
              <Link href={`/${meanwhile.slug}`} className="font-medium text-ink underline decoration-line-strong underline-offset-4">
                Chapter {meanwhile.number}: {meanwhile.title}
              </Link>
              .
            </p>
          )}
        </>
      )}
      <p className="mt-2 flex gap-5 text-sm">
        <Link href="/" className="inline-block py-3 text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
          All chapters
        </Link>
        <Link href="/glossary" className="inline-block py-3 text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
          Glossary
        </Link>
      </p>
    </nav>
  );
}
