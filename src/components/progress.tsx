"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { chapters, getChapter, type Chapter } from "@/lib/chapters";

/*
  How far the reader has got: the chapters they've finished (scrolled to the end of) and the last one they opened.
  Kept in this browser only, as a convenience; nothing breaks without it.
*/

type Progress = { read: string[]; last: string | null };

const KEY = "lights-out:progress";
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
  if (!p || (!p.last && p.read.length === 0)) return undefined;
  const last = p.last ? getChapter(p.last) : undefined;
  if (last && !p.read.includes(last.slug)) return last;
  const from = last ? chapters.indexOf(last) + 1 : 0;
  return [...chapters.slice(from), ...chapters.slice(0, from)].find((c) => !p.read.includes(c.slug));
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

/** The home page's main button: start at chapter 01, or carry on where the reader left off. */
export function ResumeLink({ className }: { className: string }) {
  const at = resumeAt(useProgress());
  const c = at ?? chapters[0];
  return (
    <Link href={`/${c.slug}`} className={className}>
      {at ? "Continue with" : "Start with"} {c.title.toLowerCase()}
      <span aria-hidden>→</span>
    </Link>
  );
}

/** On a home-page chapter card once that chapter has been read. */
export function ReadMark({ slug }: { slug: string }) {
  if (!useProgress()?.read.includes(slug)) return null;
  return (
    <span className="label flex items-center gap-1.5">
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
        <path d="M2 5.2l2 2 4-4.4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Read
    </span>
  );
}
