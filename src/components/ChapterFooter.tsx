import Link from "next/link";
import { nextChapter } from "@/lib/chapters";

/** "Up next" at the end of a chapter, linked once that chapter exists. */
export function ChapterFooter({ slug }: { slug: string }) {
  const next = nextChapter(slug);
  return (
    <nav aria-label="Next chapter" className="border-t border-line py-16">
      {next && (
        <>
          <p className="label">Up next · Chapter {next.number}</p>
          {next.ready ? (
            <Link href={`/${next.slug}`} className="group mt-3 inline-flex items-baseline gap-2 text-2xl font-semibold tracking-[-0.02em]">
              {next.title}
              <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5">
                →
              </span>
            </Link>
          ) : (
            <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-ink-3">{next.title} · coming soon</p>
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
