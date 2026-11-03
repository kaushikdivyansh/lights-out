"use client";

import { motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import { CALENDAR_AS_OF, isRun } from "@/lib/calendar";
import { isLevel, roundClimb, tracks } from "@/lib/tracks";
import { TrackLabels } from "./TrackLabels";

// three.js only loads once the explorer comes near the screen; until then, and until each model is in, the still shows
const TrackModel = dynamic(() => import("./TrackModel"), { ssr: false });
const model = (slug: string) => [`/tracks/3d/${slug}.glb`, `/tracks/3d/${slug}.json`, `/tracks/3d/${slug}-shadow.webp`];

const SECTOR_BG = ["bg-sector-1", "bg-sector-2", "bg-sector-3"];
const TYPE = { permanent: "Permanent circuit", street: "Street circuit", hybrid: "Part street, part circuit" } as const;
const km = (m: number) => `${(m / 1000).toFixed(2)} km`;
// short month, so the date fits its tile on the narrowest phones
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const srcSet = (theme: string, slug: string) => `/tracks/${theme}/sm/${slug}.webp 800w, /tracks/${theme}/lg/${slug}.webp 1600w`;
const SIZES = "(min-width: 1024px) 64rem, 100vw";
// open on the next race still to come, or the last one once the season is over
const NEXT = tracks.findIndex((t) => t.date > CALENDAR_AS_OF);
const START = NEXT === -1 ? tracks.length - 1 : NEXT;

/** Every round of the calendar: the track in 3D, coloured by sector, with its numbers. */
export function TrackExplorer() {
  const id = useId();
  const reduced = useReducedMotion();
  const [i, setI] = useState(START);
  // the track whose 3D model has taken over from its still
  const [live, setLive] = useState<string | null>(null);
  const [near, setNear] = useState(false);
  // whether the reader has started stepping through the rounds
  const [browsing, setBrowsing] = useState(false);
  const figure = useRef<HTMLElement>(null);
  const t = tracks[i];
  const is3d = live === t.slug;
  const show = (k: number) => {
    setI((k + tracks.length) % tracks.length);
    setBrowsing(true);
  };

  useEffect(() => {
    const el = figure.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setNear(true);
      io.disconnect();
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // fetch the tracks either side in the background, so stepping through doesn't flash an empty frame;
  // their models too, once 3D has worked here and the reader is stepping through
  const prefetch3d = live !== null && browsing;
  useEffect(() => {
    for (const k of [i - 1, i + 1]) {
      const slug = tracks[(k + tracks.length) % tracks.length].slug;
      for (const theme of ["light", "dark"]) {
        const img = new Image();
        img.sizes = SIZES;
        img.srcset = srcSet(theme, slug);
      }
      if (prefetch3d) for (const url of model(slug)) fetch(url).catch(() => {});
    }
  }, [i, prefetch3d]);

  const facts = [
    { label: isRun(t) ? "Raced" : "Race day", value: day(t.date) },
    { label: "Lap", value: `${t.lengthKm.toFixed(3)} km` },
    { label: "Laps", value: t.laps },
    { label: "Corners", value: t.corners },
    { label: "Climb", value: isLevel(t) ? "Level" : `~${roundClimb(t.render.climbM)} m` },
    { label: "First grand prix", value: t.firstGp },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line p-3">
        <button
          type="button"
          onClick={() => show(i - 1)}
          aria-label="Previous round"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong text-ink-2 transition-colors duration-150 hover:text-ink"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8.5 2.5 4 7l4.5 4.5" />
          </svg>
        </button>
        <label htmlFor={`${id}-round`} className="sr-only">
          Round
        </label>
        {/* 16px text, so iOS doesn't zoom in when it's tapped */}
        <select
          id={`${id}-round`}
          value={i}
          onChange={(e) => show(Number(e.target.value))}
          className="h-11 min-w-0 flex-1 rounded-full border border-line-strong bg-surface px-4 text-base"
        >
          {tracks.map((r, k) => (
            <option key={r.slug} value={k}>
              {`${r.round}. ${r.grandPrix}${isRun(r) ? "" : " (to come)"}`}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => show(i + 1)}
          aria-label="Next round"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong text-ink-2 transition-colors duration-150 hover:text-ink"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5.5 2.5 10 7l-4.5 4.5" />
          </svg>
        </button>
      </div>

      <p className="sr-only" aria-live="polite">
        Round {t.round}, {t.circuit}
      </p>

      {/* the render keeps its 16:10 frame, so switching tracks never moves the page; the strip
          under it holds the 3D model's hint and reset button, clear of the track */}
      <figure ref={figure} className="pb-11">
        <div className="relative aspect-[16/10]">
          <motion.div
            key={t.slug}
            className="absolute inset-0"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {(["light", "dark"] as const).map((theme) => (
              // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebPs, no optimisation needed
              <img
                key={theme}
                src={`/tracks/${theme}/lg/${t.slug}.webp`}
                srcSet={srcSet(theme, t.slug)}
                sizes={SIZES}
                width={1600}
                height={1000}
                alt={`${t.circuit}, ${t.corners} corners, split into three sectors`}
                decoding="async"
                className={`${theme === "light" ? "when-light" : "when-dark"} absolute inset-0 size-full ${is3d ? "invisible" : ""}`}
              />
            ))}
            {!is3d && <TrackLabels render={t.render} />}
            {near && <TrackModel slug={t.slug} name={t.circuit} onReady={() => setLive(t.slug)} />}
          </motion.div>
        </div>
      </figure>

      <div className="border-t border-line p-4 sm:p-5">
        {/* Space is reserved for the longest of each line (the name, the note, the details) at
            every width, so stepping through the rounds never moves the page. */}
        <p className="flex h-6 items-center justify-between gap-3">
          <span className="label truncate">{t.place}</span>
          {!isRun(t) && <span className="label shrink-0 rounded-full border border-line-strong px-2 py-0.5">To come</span>}
        </p>
        <h3 className="mt-1.5 min-h-16 text-2xl font-semibold tracking-[-0.02em] sm:min-h-8">{t.circuit}</h3>
        <p className="mt-2 min-h-[4.875rem] leading-relaxed text-pretty text-ink-2 sm:min-h-[3.25rem]">{t.knownFor}</p>

        <ul aria-label="Sectors" className="mt-4 grid grid-cols-3 gap-2">
          {t.render.sectorM.map((m, k) => (
            <li key={k} className="flex flex-col gap-1">
              <span aria-hidden className={`h-1.5 rounded-full ${SECTOR_BG[k]}`} />
              <span className="text-xs text-ink-3">Sector {k + 1}</span>
              <span className="text-sm font-medium tnum">{km(m)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse justify-end gap-1 bg-surface p-3">
              <dt className="text-xs text-ink-3">{f.label}</dt>
              <dd className="text-lg font-semibold tracking-[-0.01em] tnum">{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 min-h-8 text-xs leading-4 text-ink-3 sm:min-h-4">
          {t.render.corners.length === 0 && "Corner positions aren’t available for this track. "}
          {TYPE[t.type]}
          {t.sprint ? " · Sprint weekend" : ""} · {t.distanceKm.toFixed(1)} km race
        </p>
      </div>
    </div>
  );
}
