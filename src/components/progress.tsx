"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { chapters, getChapter, type Chapter } from "@/lib/chapters";
import { PROGRESS_KEY as KEY, RESUME_CSS, resumeFrom } from "@/lib/resume";

/*
  How far the reader has got: the chapters they've finished (scrolled to the end of) and the last one they opened.
  Kept in this browser only, as a convenience; nothing breaks without it.
*/

type Progress = { read: string[]; last: string | null };

const EMPTY: Progress = { read: [], last: null };
const listeners = new Set<() => void>();
let cache: Progress | null = null;

function load(): Progress {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && Array.isArray(v.read) ? { read: v.read, last: typeof v.last === "string" ? v.last : null } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function save(p: Progress) {
  cache = p;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // keep other open tabs in step
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = load();
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const snapshot = () => (cache ??= load());

/** The reader's progress, or null on the server and in the first render, so hydration matches. */
export function useProgress(): Progress | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/** Where to pick up: the last chapter opened if it isn't finished, otherwise the next unread one after it. */
export function resumeAt(p: Progress | null): Chapter | undefined {
  const slug = p && resumeFrom(JSON.stringify(p));
  return slug ? getChapter(slug) : undefined;
}

/**
 * Put at the end of a chapter: notes the chapter as the last one opened, and as read once its end scrolls into view.
 */
export function ChapterProgress({ slug }: { slug: string }) {
  const end = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const p = snapshot();
    if (p.last !== slug) save({ ...p, last: slug });
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      const q = snapshot();
      if (!q.read.includes(slug)) save({ ...q, read: [...q.read, slug] });
      io.disconnect();
    });
    io.observe(end.current!);
    return () => io.disconnect();
  }, [slug]);
  return <span ref={end} aria-hidden />;
}

/**
 * The home page's main button: start at chapter 01, or carry on where the reader left off.
 *
 * Progress lives in localStorage, which the server can't see. So until React has read it, every version of the
 * button is in the page and CSS shows the one RESUME_SCRIPT picked in <head>, before the first paint; then React
 * keeps only that one. Rendering "Start with" and swapping it after hydration flashed the wrong label for returning
 * readers.
 */
export function ResumeLink({ className }: { className: string }) {
  const progress = useProgress();
  if (progress === null) {
    return (
      <>
        <style>{RESUME_CSS}</style>
        <Link href={`/${chapters[0].slug}`} className={className} data-resume-option="start">
          {label(undefined)}
        </Link>
        {chapters.map((c) => (
          <Link key={c.slug} href={`/${c.slug}`} className={className} data-resume-option={c.slug}>
            {label(c)}
          </Link>
        ))}
      </>
    );
  }
  const at = resumeAt(progress);
  return (
    <Link href={`/${(at ?? chapters[0]).slug}`} className={className}>
      {label(at)}
    </Link>
  );
}

const label = (at: Chapter | undefined) => `${at ? "Continue with" : "Start with"} ${(at ?? chapters[0]).title.toLowerCase()}`;

/** On a home-page chapter card once that chapter has been read. */
export function ReadMark({ slug }: { slug: string }) {
  if (!useProgress()?.read.includes(slug)) return null;
  return (
    <span className="label flex items-center gap-1.5">
      <Check size={10} />
      Read
    </span>
  );
}
