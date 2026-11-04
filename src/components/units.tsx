"use client";

import { type ReactNode, useRef, useSyncExternalStore } from "react";
import { withoutTransition } from "./Segmented";

/*
  The viewer's speed unit, shared by every graphic on the page and remembered
  across visits. All speeds are stored in km/h and converted only for display.

  The server can't know the saved unit, so anything visible on first paint is
  rendered in both units and UNIT_CSS shows one, keyed off
  <html data-speed-unit="mph">. UNIT_SCRIPT sets that in <head> before the
  page paints, so an mph reader never sees km/h flash first. Both go in <head>
  together, so the rules can't arrive later than the markup they hide. The hook
  is only for things drawn after hydration, like animations.
*/

export type SpeedUnit = "kmh" | "mph";

const KEY = "lights-out:speed-unit";
const MPH_PER_KMH = 0.621371;
const listeners = new Set<() => void>();

/** Inline in <head>: marks <html data-speed-unit="mph"> before first paint for a saved mph choice. */
export const UNIT_SCRIPT = `(function(){try{if(localStorage.getItem("${KEY}")==="mph")document.documentElement.dataset.speedUnit="mph"}catch(e){}})()`;

/**
 * Inline in <head>: shows the reader's unit (.when-kmh / .when-mph) and puts the toggle's pill under it.
 *
 * The pill can't be measured before the page's script runs, so it is worked out here instead: every character of
 * Geist Mono (and of its fallback, see globals.css) is 0.6em wide, so each option is its 10px padding either side
 * plus 0.6em a character, "km/h" 2.4em and "mph" 1.8em, all inside the group's 2px padding. The em is the pill's
 * own font size, the options' 11px.
 */
export const UNIT_CSS =
  ".when-mph{display:none}" +
  ':root[data-speed-unit="mph"] .when-mph{display:inline}' +
  ':root[data-speed-unit="mph"] .when-kmh{display:none}' +
  "[data-unit-pill]{clip-path:inset(2px calc(22px + 1.8em) 2px 2px round 9999px)}" +
  ':root[data-speed-unit="mph"] [data-unit-pill]{clip-path:inset(2px 2px 2px calc(22px + 2.4em) round 9999px)}';

function mark(unit: SpeedUnit) {
  if (unit === "mph") document.documentElement.dataset.speedUnit = "mph";
  else delete document.documentElement.dataset.speedUnit;
}
let current: SpeedUnit | null = null;

function read(): SpeedUnit {
  try {
    return localStorage.getItem(KEY) === "mph" ? "mph" : "kmh";
  } catch {
    return "kmh";
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Keep other open tabs in sync.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    current = read();
    mark(current);
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  current ??= read();
  return current;
}

export function setSpeedUnit(unit: SpeedUnit) {
  current = unit;
  mark(unit);
  try {
    localStorage.setItem(KEY, unit);
  } catch {
    // Storage can be unavailable (private mode); the choice still applies for this visit.
  }
  listeners.forEach((l) => l());
}

/**
 * The current unit, for code that runs after hydration (the server always says km/h).
 * For text on the page use SpeedValue, SpeedUnitLabel or BothUnits, which are right from the first frame.
 */
export function useSpeedUnit() {
  return useSyncExternalStore(subscribe, getSnapshot, () => "kmh" as const);
}

/** The unit in effect right now, read from <html>, so it's right even before React hydrates. Browser only. */
export function pageSpeedUnit(): SpeedUnit {
  return document.documentElement.dataset.speedUnit === "mph" ? "mph" : "kmh";
}

export function convertSpeed(kmh: number, unit: SpeedUnit) {
  return unit === "mph" ? kmh * MPH_PER_KMH : kmh;
}

export function unitLabel(unit: SpeedUnit) {
  return unit === "mph" ? "mph" : "km/h";
}

/** Renders both versions of something; CSS shows the one for the viewer's unit. */
export function BothUnits({ kmh, mph }: { kmh: ReactNode; mph: ReactNode }) {
  return (
    <>
      <span className="when-kmh">{kmh}</span>
      <span className="when-mph">{mph}</span>
    </>
  );
}

/** A speed as a rounded number in the viewer's unit. */
export function SpeedValue({ kmh }: { kmh: number }) {
  return <BothUnits kmh={Math.round(kmh)} mph={Math.round(convertSpeed(kmh, "mph"))} />;
}

export function SpeedUnitLabel() {
  return <BothUnits kmh="km/h" mph="mph" />;
}

const OPTIONS: { key: SpeedUnit; label: string }[] = [
  { key: "kmh", label: "km/h" },
  { key: "mph", label: "mph" },
];

const OPTION =
  "relative rounded-full px-2.5 py-1 font-mono text-[11px] font-medium before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-['']";

/**
 * Where the pill sits is decided in CSS ([data-unit-pill] in UNIT_CSS), so it's right before hydration, and slides
 * when the unit changes. Like Segmented, the pill is a light-on-dark copy of the labels clipped to the chosen one.
 * The options keep their own widths, so the header gives the section title every pixel it can.
 */
export function UnitToggle() {
  const unit = useSpeedUnit();
  const pill = useRef<HTMLDivElement>(null);
  return (
    <div role="group" aria-label="Speed units" className="relative flex rounded-full border border-line-strong p-0.5">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={unit === o.key}
          onClick={(e) => {
            // from the keyboard the pill moves at once, as in Segmented
            if (e.detail === 0 && pill.current) withoutTransition(pill.current, () => setSpeedUnit(o.key));
            else setSpeedUnit(o.key);
          }}
          className={`${OPTION} text-ink-2 transition-colors duration-150 hover:text-ink`}
        >
          {o.label}
        </button>
      ))}
      <div
        ref={pill}
        data-unit-pill
        aria-hidden
        className="pointer-events-none absolute inset-0 flex rounded-full bg-ink p-0.5 font-mono text-[11px] text-bg select-none motion-safe:transition-[clip-path] motion-safe:duration-200 motion-safe:ease-in-out"
      >
        {OPTIONS.map((o) => (
          <span key={o.key} className={`${OPTION} before:hidden`}>
            {o.label}
          </span>
        ))}
      </div>
    </div>
  );
}
