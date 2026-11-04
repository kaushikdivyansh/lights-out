"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useState } from "react";

type Flag = { key: string; name: string; means: string; does: string; art: ReactNode };

const YELLOW = "#f5c518";
const RED = "#d92a2a";
const GREEN = "#1f9d55";
const BLUE = "#2563eb";
const ORANGE = "#f28c28";

/* Flags are drawn on a 60 × 40 canvas. */
const FLAGS: Flag[] = [
  {
    key: "green",
    name: "Green",
    means: "The track is clear. Whatever caused a slowdown has been dealt with.",
    does: "Back up to racing speed.",
    art: <rect width="60" height="40" fill={GREEN} />,
  },
  {
    key: "yellow",
    name: "Yellow",
    means: "Danger ahead, such as a car stopped beside the track.",
    does: "Slow down, no overtaking, and be ready to change line.",
    art: <rect width="60" height="40" fill={YELLOW} />,
  },
  {
    key: "double-yellow",
    name: "Double yellow",
    means: "Serious danger: the track may be partly blocked, or marshals are working on it.",
    does: "Slow right down, no overtaking, and be ready to stop.",
    art: (
      <>
        <rect width="28" height="40" fill={YELLOW} />
        <rect x="32" width="28" height="40" fill={YELLOW} />
      </>
    ),
  },
  {
    key: "red",
    name: "Red",
    means: "The session is stopped, usually after a big crash or heavy rain.",
    does: "Slow down and return to the pit lane. No overtaking.",
    art: <rect width="60" height="40" fill={RED} />,
  },
  {
    key: "blue",
    name: "Blue",
    means: "A faster car is about to lap you.",
    does: "Let it past at the first safe chance. Ignoring blue flags earns a penalty.",
    art: <rect width="60" height="40" fill={BLUE} />,
  },
  {
    key: "white",
    name: "White",
    means: "A slow vehicle is ahead, such as a recovery truck or a damaged car limping back.",
    does: "Take care and expect to come up on it quickly.",
    art: <rect width="60" height="40" fill="#f4f4f4" stroke="#bbb" strokeWidth="1" />,
  },
  {
    key: "slippery",
    name: "Red and yellow stripes",
    means: "The track ahead is slippery: oil, water or loose debris.",
    does: "Take care through that part of the lap.",
    art: (
      <>
        <rect width="60" height="40" fill={YELLOW} />
        {[6, 18, 30, 42, 54].map((x) => (
          <rect key={x} x={x - 3} width="6" height="40" fill={RED} />
        ))}
      </>
    ),
  },
  {
    key: "warning",
    name: "Black and white",
    means: "A warning for unsporting driving, often for running wide past the track limits too many times. It’s shown with the car’s number.",
    does: "Clean it up. Next time, it’s a penalty.",
    art: (
      <>
        <rect width="60" height="40" fill="#f4f4f4" />
        <path d="M0 0 L60 0 L0 40 Z" fill="#111" />
      </>
    ),
  },
  {
    key: "meatball",
    name: "Black with orange disc",
    means: "The car has a mechanical problem that could be dangerous, such as a loose part. Fans call it the meatball.",
    does: "Come into the pits to get it fixed.",
    art: (
      <>
        <rect width="60" height="40" fill="#111" />
        <circle cx="30" cy="20" r="11" fill={ORANGE} />
      </>
    ),
  },
  {
    key: "black",
    name: "Black",
    means: "The driver has been disqualified. It’s shown with the car’s number.",
    does: "Return to the pits and stop. Their race is over.",
    art: <rect width="60" height="40" fill="#111" stroke="#444" strokeWidth="1" />,
  },
  {
    key: "chequered",
    name: "Chequered",
    means: "The end of the session or race.",
    does: "Finish the lap and return to the pits.",
    art: (
      <>
        <rect width="60" height="40" fill="#f4f4f4" />
        {Array.from({ length: 6 * 4 }, (_, i) => {
          const x = i % 6;
          const y = Math.floor(i / 6);
          return (x + y) % 2 ? null : <rect key={i} x={x * 10} y={y * 10} width="10" height="10" fill="#111" />;
        })}
      </>
    ),
  },
];

/** Tap a flag to see what it means and what the driver must do. */
export function FlagsExplorer() {
  const reduced = useReducedMotion();
  const [selected, setSelected] = useState(FLAGS[1]);

  return (
    <div className="grid overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-[1fr_22rem]">
      <div role="group" aria-label="Flags" className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-4 lg:grid-cols-4">
        {FLAGS.map((f) => {
          const on = f === selected;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={on}
              onClick={() => setSelected(f)}
              className={`flex flex-col items-center gap-2 rounded-xl border p-2.5 text-center transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.98] ${
                on ? "border-line-strong bg-surface-2" : "border-transparent hover:bg-surface-2"
              }`}
            >
              <svg viewBox="0 0 60 40" className="w-14 rounded-[3px] shadow-sm" aria-hidden>
                {f.art}
              </svg>
              <span className={`text-xs leading-tight ${on ? "text-ink" : "text-ink-2"}`}>{f.name}</span>
            </button>
          );
        })}
      </div>

      {/* min height fits the longest description, so switching flags doesn't move the page */}
      <div className="flex min-h-[24rem] flex-col gap-4 border-t border-line p-5 lg:border-t-0 lg:border-l" aria-live="polite">
        <div className="flex h-28 items-center justify-center rounded-xl bg-bg">
          {/* the flag on its pole, waving */}
          <svg viewBox="0 0 90 70" className="h-24" aria-hidden>
            <rect x="8" y="4" width="3" height="64" rx="1.5" fill="var(--ink-3)" />
            <motion.g
              key={selected.key}
              style={{ originX: "11px", originY: "8px" }}
              initial={{ opacity: 0 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, skewY: [0, -5, 0, 5, 0], scaleX: [1, 0.96, 1, 0.97, 1] }}
              transition={
                reduced ? { duration: 0.15 } : { opacity: { duration: 0.15 }, default: { duration: 1.8, repeat: 2, ease: "easeInOut" } }
              }
            >
              <g transform="translate(11 8)">{selected.art}</g>
            </motion.g>
          </svg>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selected.key}
            initial={reduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <h3 className="text-xl font-semibold tracking-[-0.02em]">{selected.name} flag</h3>
            <p className="mt-2 leading-relaxed text-pretty text-ink-2">{selected.means}</p>
            <p className="label mt-5">What the driver does</p>
            <p className="mt-2 leading-relaxed text-pretty">{selected.does}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
