"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MENU_ITEM, MENU_LABEL, MENU_POPUP, MENU_POSITIONER, menuDot } from "@/components/menu-styles";
import { chapters } from "@/lib/chapters";
import { useProgress } from "./progress";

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
  const progress = useProgress();
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chapter) return;
    let found: Entry[] = [];
    let article: HTMLElement | undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      let i = -1;
      found.forEach((s, j) => {
        if (s.el.getBoundingClientRect().top < READING_LINE) i = j;
      });
      setActive(i);
      if (article && bar.current) {
        const top = article.getBoundingClientRect().top + scrollY;
        const p = (scrollY - top) / Math.max(1, article.offsetHeight - innerHeight);
        bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // Read the chapter's sections once it is showing. Next keeps the page you came from in the document, hidden,
    // so take only the article that is visible, and its own headings rather than the first with that id. Until the
    // page shows (in development Next hides it until its CSS has loaded), look again each frame, for up to 2 s.
    let tries = 0;
    const read = () => {
      article = [...document.querySelectorAll<HTMLElement>("main article")].find((a) => a.checkVisibility());
      if (!article) {
        frame = tries++ < 120 ? requestAnimationFrame(read) : 0;
        return;
      }
      found = [...article.querySelectorAll<HTMLElement>(":scope > section[aria-labelledby]")].flatMap((el) => {
        const h = el.querySelector<HTMLElement>(`#${CSS.escape(el.getAttribute("aria-labelledby")!)}`);
        return h ? [{ id: h.id, title: h.textContent!.trim(), el }] : [];
      });
      setSections(found);
      update();
    };
    frame = requestAnimationFrame(read);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [chapter]);

  if (!chapter) return null;
  const current = active >= 0 ? sections[active] : undefined;

  const jump = (s: Entry) => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: s.el.getBoundingClientRect().top + scrollY - HEADER, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <>
      <span aria-hidden className="hidden h-5 w-px bg-line-strong sm:block" />
      <Menu.Root modal={false}>
        <Menu.Trigger
          data-section-nav
          className="flex h-11 min-w-0 items-center gap-2.5 rounded-full px-2 text-left text-sm hover:bg-surface-2 data-popup-open:bg-surface-2"
        >
          <span className="label tnum shrink-0">{chapter.number}</span>
          <span className="min-w-0 truncate font-medium">{current ? current.title : chapter.title}</span>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0 text-ink-3">
            <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          </svg>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start" collisionPadding={12} className={MENU_POSITIONER}>
            <Menu.Popup className={`${MENU_POPUP} max-h-[var(--available-height)] w-72 max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain`}>
              <Menu.Group>
                <Menu.GroupLabel className={MENU_LABEL}>
                  Chapter {chapter.number} · {chapter.title}
                </Menu.GroupLabel>
                {sections.map((s, i) => (
                  <Menu.Item key={s.id} onClick={() => jump(s)} className={`${MENU_ITEM} ${i === active ? "text-ink" : ""}`}>
                    <span aria-hidden className={menuDot(i === active ? "here" : i < active ? "done" : "ahead")} />
                    {s.title}
                  </Menu.Item>
                ))}
              </Menu.Group>
              <Menu.Separator className="mx-3 my-1.5 h-px bg-line" />
              {/* every chapter, grey once read: the way to another chapter without going back to the home page */}
              <Menu.Group>
                <Menu.GroupLabel className={MENU_LABEL}>All chapters</Menu.GroupLabel>
                {chapters.map((c) => (
                  <Menu.LinkItem
                    key={c.slug}
                    closeOnClick
                    render={<Link href={`/${c.slug}`} />}
                    aria-current={c.slug === chapter.slug ? "page" : undefined}
                    className={`${MENU_ITEM} ${c.slug === chapter.slug ? "text-ink" : ""}`}
                  >
                    <span aria-hidden className={menuDot(c.slug === chapter.slug ? "here" : progress?.read.includes(c.slug) ? "done" : "ahead")} />
                    <span className="label tnum">{c.number}</span>
                    {c.title}
                  </Menu.LinkItem>
                ))}
              </Menu.Group>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <div
        ref={bar}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 origin-left bg-signal"
        style={{ transform: "scaleX(0)" }}
      />
    </>
  );
}
