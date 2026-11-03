import type { ReactNode } from "react";

/**
 * One section of a chapter: a heading, a few paragraphs, and the graphic they explain. On wide screens a split
 * section pins its text beside the graphic, and a wide one sets a big heading beside its text with the graphic
 * running past the text column below (layout in globals.css, .chapter-split / .chapter-wide). Choose `wide` for a
 * graphic that is wide and short at full width, such as a timeline. Phones stack both.
 */
export function ChapterSection({
  id,
  eyebrow,
  title,
  figure,
  note,
  wide = false,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  figure: ReactNode;
  /** A small print line under the graphic. */
  note?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-20 border-t border-line py-16 ${wide ? "chapter-wide lg:pt-28 lg:pb-24" : "chapter-split lg:py-12"}`}
    >
      {eyebrow && <p className="label mb-3">{eyebrow}</p>}
      <h2
        id={`${id}-title`}
        className={`font-display text-3xl font-semibold tracking-[-0.01em] ${wide ? "lg:text-6xl lg:leading-none lg:tracking-[-0.02em]" : "lg:text-2xl"}`}
      >
        {title}
      </h2>
      <div
        className={`chapter-text mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2 ${wide ? "lg:mt-0 lg:text-lg" : "lg:text-[15px]"}`}
      >
        {children}
      </div>
      <div className={`chapter-figure mt-8 ${wide ? "lg:mt-14" : "lg:mt-0"}`}>
        {figure}
        {note && <p className="mt-3 max-w-2xl text-xs text-ink-3">{note}</p>}
      </div>
    </section>
  );
}
