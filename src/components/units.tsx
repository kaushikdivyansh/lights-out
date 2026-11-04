"use client";

import { type ReactNode, useSyncExternalStore } from "react";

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
 * Inline in <head>: shows the reader's unit (.when-kmh / .when-mph) and presses the matching toggle button.
 * Unlayered, so the pressed colours beat Tailwind's hover colour.
 */
export const UNIT_CSS =
  ".when-mph{display:none}" +
  ':root[data-speed-unit="mph"] .when-mph{display:inline}' +
  ':root[data-speed-unit="mph"] .when-kmh{display:none}' +
  ':root:not([data-speed-unit="mph"]) [data-unit-option="kmh"],' +
  ':root[data-speed-unit="mph"] [data-unit-option="mph"]{background:var(--ink);color:var(--bg)}';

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

/** Which button looks pressed is decided in CSS ([data-unit-option] in UNIT_CSS), so it's right before hydration. */
export function UnitToggle() {
  const unit = useSpeedUnit();
  return (
    <div role="group" aria-label="Speed units" className="flex rounded-full border border-line-strong p-0.5">
      {OPTIONS.map((o) => {
        const on = unit === o.key;
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            data-unit-option={o.key}
            onClick={() => setSpeedUnit(o.key)}
            className="relative rounded-full px-2.5 py-1 font-mono text-[11px] font-medium text-ink-2 transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] hover:text-ink"
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
