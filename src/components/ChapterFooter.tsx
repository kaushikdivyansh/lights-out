import Link from "next/link";
import { NEW_RULES, nextChapter, previousChapter } from "@/lib/chapters";
import { ArrowText } from "./Arrow";
import { ChapterProgress } from "./progress";

const LINK = "inline-block py-3 text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink";

/** The end of a chapter: the next one with what it covers, or a send-off after the last, then the way back. */
export function ChapterFooter({ slug }: { slug: string }) {
  const prev = previousChapter(slug);
  const next = nextChapter(slug);
  return (
    <nav aria-label="Chapters" className="border-t border-line py-16">
      <ChapterProgress slug={slug} />
      {next ? (
        <>
          <p className="label">Up next · Chapter {next.number}</p>
          {/* padded to a 44px tap target, the padding taken back by the margins so nothing moves */}
          <Link href={`/${next.slug}`} className="group mt-1.5 -mb-1.5 inline-block py-1.5 font-display text-2xl font-semibold tracking-[-0.01em]">
            <ArrowText text={next.title} weight={2.5} nudge className="text-ink-3" />
          </Link>
          <p className="mt-2 max-w-xl leading-relaxed text-pretty text-ink-2">{next.blurb}</p>
        </>
      ) : (
        <>
          <p className="label">The end</p>
          <p className="mt-3 font-display text-2xl font-semibold tracking-[-0.01em]">That’s every chapter.</p>
          <p className="mt-2 max-w-xl leading-relaxed text-pretty text-ink-2">
            You can follow a race now, and see why the drivers do what they do. Keep the glossary for the words
            commentators use.
          </p>
        </>
      )}
      <p className="mt-6 flex flex-wrap gap-x-5 text-sm">
        {prev && (
          <Link href={`/${prev.slug}`} className={`group ${LINK}`}>
            <ArrowText dir="left" text={`Chapter ${prev.number}: ${prev.title}`} nudge />
          </Link>
        )}
        <Link href="/" className={LINK}>
          All chapters
        </Link>
        <Link href="/glossary" className={LINK}>
          Glossary
        </Link>
        {!next && (
          <Link href={`/${NEW_RULES.slug}`} className={LINK}>
            {NEW_RULES.title}
          </Link>
        )}
      </p>
    </nav>
  );
}
