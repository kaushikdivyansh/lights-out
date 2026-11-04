"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { glossary, type TermSlug } from "@/lib/glossary";

const EDGE = 12; // keep the card this far from the viewport edges
const HEADER = 64; // the sticky header covers the top of the viewport
const HOVER_DELAY = 120;
const GAP = 8; // between the word and the card

/**
 * A piece of jargon in running text. Hover (with a mouse), tap or focus it to
 * see the glossary definition, with a link to the term's own page. Never the
 * only way to learn something: the chapter text still explains the idea.
 */
export function Term({ slug, children }: { slug: TermSlug; children?: ReactNode }) {
  const entry = glossary[slug];
  const tipId = useId();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const later = (next: boolean) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), HOVER_DELAY);
  };

  // The card is position: fixed, so it can never widen the page on a phone.
  // Centre it over the word, keep it on screen, and flip it below the word near
  // the top. Layout sizes are used because the entrance animation scales it.
  useLayoutEffect(() => {
    const tip = tipRef.current;
    const word = buttonRef.current;
    if (!open || !tip || !word) return;
    const vw = document.documentElement.clientWidth;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const r = word.getBoundingClientRect();
    const below = r.top - h - GAP < HEADER;
    tip.style.left = `${Math.min(Math.max(r.left + r.width / 2 - w / 2, EDGE), vw - EDGE - w)}px`;
    tip.style.top = `${below ? r.bottom + GAP : r.top - h - GAP}px`;
    tip.style.transformOrigin = below ? "top center" : "bottom center";
  }, [open]);

  // Close on Escape, a tap anywhere else, or scrolling (the card doesn't follow the page).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <span
      ref={wrapRef}
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && later(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && later(false)}
      // Stay open while focus moves from the word into the card's link.
      onBlur={(e) => !wrapRef.current?.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? tipId : undefined}
        onClick={() => {
          clearTimeout(timer.current);
          setOpen((o) => !o);
        }}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOpen(true)}
        className="cursor-help text-inherit underline decoration-ink-3/70 decoration-dotted decoration-[1.5px] underline-offset-[5px] transition-[text-decoration-color] duration-150 hover:decoration-ink"
      >
        {children ?? entry.term}
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            ref={tipRef}
            id={tipId}
            role="dialog"
            aria-label={entry.term}
            initial={{ opacity: 0, scale: reduced ? 1 : 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: reduced ? 1 : 0.96 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 left-0 z-50 block w-64 max-w-[calc(100vw-24px)] rounded-xl border border-line-strong bg-surface-2 p-3 text-left text-sm leading-relaxed font-normal text-ink-2 shadow-[0_12px_32px_-8px_var(--shadow)]"
          >
            <span className="block font-medium text-ink">{entry.term}</span>
            <span className="mt-1 block text-pretty">{entry.definition}</span>
            {/* 44px tall to tap; the negative margins keep the popover the size it was */}
            <Link
              href={`/glossary/${slug}`}
              className="-mt-0.5 -mb-1.5 inline-flex min-h-11 items-center text-xs font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              More about {entry.term}
            </Link>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
