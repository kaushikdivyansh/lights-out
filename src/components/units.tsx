"use client";

import { useSyncExternalStore } from "react";

/*
  The viewer's speed unit, shared by every graphic on the page and remembered
  across visits. All speeds are stored in km/h and converted only for display.
*/

export type SpeedUnit = "kmh" | "mph";

const KEY = "lights-out:speed-unit";
const MPH_PER_KMH = 0.621371;
const listeners = new Set<() => void>();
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
  try {
    localStorage.setItem(KEY, unit);
  } catch {
    // Storage can be unavailable (private mode); the choice still applies for this visit.
  }
  listeners.forEach((l) => l());
}

/** The current unit. The server always renders km/h; the saved choice applies after hydration. */
export function useSpeedUnit() {
  return useSyncExternalStore(subscribe, getSnapshot, () => "kmh" as const);
}

export function convertSpeed(kmh: number, unit: SpeedUnit) {
  return unit === "mph" ? kmh * MPH_PER_KMH : kmh;
}

export function unitLabel(unit: SpeedUnit) {
  return unit === "mph" ? "mph" : "km/h";
}

/** A speed as a rounded number in the viewer's unit. */
export function SpeedValue({ kmh }: { kmh: number }) {
  const unit = useSpeedUnit();
  return <>{Math.round(convertSpeed(kmh, unit))}</>;
}

export function SpeedUnitLabel() {
  return <>{unitLabel(useSpeedUnit())}</>;
}

/**
 * Prose with speeds written as {{300}} (km/h). Each becomes "300 km/h" or, in
 * mph, a round "180 mph": copy says things like "over 300 km/h", so it rounds down.
 */
export function SpeedText({ text }: { text: string }) {
  const unit = useSpeedUnit();
  return (
    <>
      {text.split(/\{\{(\d+)\}\}/).map((part, i) => {
        if (i % 2 === 0) return part;
        const kmh = Number(part);
        const value = unit === "mph" ? Math.floor(convertSpeed(kmh, unit) / 10) * 10 : kmh;
        return (
          <span key={i} className="whitespace-nowrap">
            {value} {unitLabel(unit)}
          </span>
        );
      })}
    </>
  );
}

const OPTIONS: { key: SpeedUnit; label: string }[] = [
  { key: "kmh", label: "km/h" },
  { key: "mph", label: "mph" },
];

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
            onClick={() => setSpeedUnit(o.key)}
            className={`relative rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2 before:content-[''] ${
              on ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
