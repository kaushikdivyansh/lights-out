"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { chapters } from "@/lib/chapters";

type Entry = { id: string; title: string; el: HTMLElement };

const READING_LINE = 120; // a section is being read once its top passes this far below the top of the window
const HEADER = 72; // jumping to a section leaves this much room for the sticky header

/**
 * In the site header on a chapter page: the section being read, a list of the chapter's sections to jump to, and
 * reading progress as a line along the header's bottom edge. Sections are read from the page itself
 * (`main article > section[aria-labelledby]`), so every chapter gets it without listing them twice.
 */
export function SectionNav() {
  const pathname = usePathname();
  const chapter = chapters.find((c) => `/${c.slug}` === pathname);
  const [sections, setSections] = useState<Entry[]>([]);
  const [active, setActive] = useState(-1);
  const bar = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!chapter) return;
    let found: Entry[] = [];
    let frame = 0;
    const update = () => {
      frame = 0;
      let i = -1;
      found.forEach((s, j) => {
        if (s.el.getBoundingClientRect().top < READING_LINE) i = j;
      });
      setActive(i);
      const article = document.querySelector<HTMLElement>("main article");
      if (article && bar.current) {
        const top = article.getBoundingClientRect().top + scrollY;
        const p = (scrollY - top) / Math.max(1, article.offsetHeight - innerHeight);
        bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // read the page's sections once it has rendered
    frame = requestAnimationFrame(() => {
      found = [...document.querySelectorAll<HTMLElement>("main article > section[aria-labelledby]")].flatMap((el) => {
        const h = document.getElementById(el.getAttribute("aria-labelledby")!);
        return h ? [{ id: h.id, title: h.textContent!.trim(), el }] : [];
      });
      setSections(found);
      update();
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [chapter]);

  // open the list under its button
  useEffect(() => {
    const el = menu.current;
    if (!el) return;
    const place = (e: Event) => {
      if ((e as ToggleEvent).newState !== "open" || !trigger.current) return;
      const r = trigger.current.getBoundingClientRect();
      el.style.left = `${Math.max(12, Math.min(r.left, innerWidth - el.offsetWidth - 12))}px`;
      el.style.top = `${r.bottom + 8}px`;
    };
    el.addEventListener("toggle", place);
    return () => el.removeEventListener("toggle", place);
  }, [chapter]);

  if (!chapter) return null;
  const current = active >= 0 ? sections[active] : undefined;

  const jump = (s: Entry) => {
    menu.current?.hidePopover();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: s.el.getBoundingClientRect().top + scrollY - HEADER, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <>
      <span aria-hidden className="hidden h-5 w-px bg-line-strong sm:block" />
      <button
        ref={trigger}
        type="button"
        popoverTarget="chapter-sections"
        data-section-nav
        className="flex h-11 min-w-0 items-center gap-2.5 rounded-full px-2 text-left text-sm hover:bg-surface-2"
      >
        <span className="label tnum shrink-0">{chapter.number}</span>
        <span className="min-w-0 truncate font-medium">{current ? current.title : chapter.title}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0 text-ink-3">
          <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </svg>
      </button>
      <div
        ref={menu}
        id="chapter-sections"
        popover="auto"
        className="fixed inset-auto m-0 h-fit w-72 max-w-[calc(100vw-24px)] rounded-xl border border-line bg-surface p-1.5 text-ink shadow-[0_8px_30px_var(--shadow)]"
      >
        <p className="label px-3 pt-2 pb-1">
          Chapter {chapter.number} · {chapter.title}
        </p>
        <ol>
          {sections.map((s, i) => (
            <li key={s.id}>
              <a
                href={`#${s.el.id || s.id}`}
                aria-current={i === active ? "location" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  jump(s);
                }}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors hover:bg-surface-2 ${
                  i === active ? "text-ink" : "text-ink-2"
                }`}
              >
                <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${i === active ? "bg-signal" : i < active ? "bg-ink-3" : "bg-line-strong"}`} />
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </div>
      <div
        ref={bar}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 origin-left bg-signal"
        style={{ transform: "scaleX(0)" }}
      />
    </>
  );
}
