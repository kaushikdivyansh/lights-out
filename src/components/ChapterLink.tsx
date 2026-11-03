import Link from "next/link";
import { Fragment } from "react";
import { getChapter } from "@/lib/chapters";

/** A link to another chapter, named "Chapter 03: The car" from the chapter list, so it stays right if they move. */
export function ChapterLink({ slug }: { slug: string }) {
  const c = getChapter(slug)!;
  return (
    <Link href={`/${c.slug}`} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
      Chapter {c.number}: {c.title}
    </Link>
  );
}

/** Under a chapter's introduction: the chapters it assumes you've read (`buildsOn` in lib/chapters.ts). */
export function BuildsOn({ slug }: { slug: string }) {
  const before = getChapter(slug)?.buildsOn ?? [];
  if (before.length === 0) return null;
  return (
    <p className="mt-6 text-sm leading-relaxed text-ink-3">
      Builds on{" "}
      {before.map((s, i) => (
        <Fragment key={s}>
          {i > 0 && " and "}
          <ChapterLink slug={s} />
        </Fragment>
      ))}
      .
    </p>
  );
}
