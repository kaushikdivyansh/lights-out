"use client";

import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

/*
  A row of options where one is chosen: the camera on the corner, one stop or two, understeer or oversteer.

  The chosen option's pill slides to the new one rather than jumping. The pill is a second copy of the labels in
  the pill's colours, laid exactly over the first and clipped to the chosen option, so a label changes colour
  only where the pill is under it, never ahead of it. The copy is hidden from screen readers, can't be selected
  or copied, and lets clicks through to the real buttons underneath.

  A choice made from the keyboard moves the pill at once: someone stepping through with Tab and Space wants the
  answer, not the motion. Until the pill is measured (the server's HTML, the first frame), the chosen button
  paints its own fill.
*/

/** Applies a style change with the element's transitions off, then turns them back on. */
export function withoutTransition(el: HTMLElement, change: () => void) {
  el.style.transition = "none";
  change();
  // reading the style applies the change now, before transitions come back, so nothing animates
  void getComputedStyle(el).clipPath;
  el.style.transition = "";
}

const ITEM =
  "relative rounded-full py-1 text-xs font-medium whitespace-nowrap before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-['']";

export type SegmentOption<T> = { value: T; label: ReactNode };

type Props<T> = {
  /** Names the group for screen readers, e.g. "Camera". */
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentOption<T>[];
  /** On the group, for its place in the layout. */
  className?: string;
  /** On every option: its padding (px-3 by default) and type. */
  itemClassName?: string;
};

export function Segmented<T>({ label, value, onChange, options, className = "", itemClassName = "px-3" }: Props<T>) {
  const group = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const [ready, setReady] = useState(false);
  // the next move came from the keyboard (or a screen reader): no slide
  const instant = useRef(false);
  const chosen = options.findIndex((o) => o.value === value);

  useLayoutEffect(() => {
    const el = group.current;
    const overlay = pill.current;
    if (!el || !overlay) return;
    const place = () => {
      const b = items.current[chosen];
      if (!b) {
        overlay.style.visibility = "hidden";
        return;
      }
      overlay.style.visibility = "";
      // Measured to the subpixel (offsetLeft and offsetWidth round, which left the pill a pixel off one end), from
      // inside the group's border, where the overlay is placed. Divided by any scale an ancestor is animating.
      const g = el.getBoundingClientRect();
      const r = b.getBoundingClientRect();
      const k = el.offsetWidth / g.width || 1;
      const x0 = g.left + el.clientLeft / k;
      const y0 = g.top + el.clientTop / k;
      const inset = [r.top - y0, x0 + el.clientWidth / k - r.right, y0 + el.clientHeight / k - r.bottom, r.left - x0].map((v) => `${(v * k).toFixed(2)}px`);
      const clip = `inset(${inset.join(" ")} round 9999px)`;
      if (instant.current) withoutTransition(overlay, () => (overlay.style.clipPath = clip));
      else overlay.style.clipPath = clip;
      instant.current = false;
    };
    place();
    setReady(true);
    // the labels change width when the fonts arrive and at breakpoints
    const ro = new ResizeObserver(place);
    ro.observe(el);
    items.current.forEach((b) => b && ro.observe(b));
    return () => ro.disconnect();
  }, [chosen, options.length]);

  return (
    <div ref={group} role="group" aria-label={label} className={`relative flex w-fit rounded-full border border-line-strong p-0.5 ${className}`}>
      {options.map((o, i) => {
        const on = i === chosen;
        return (
          <button
            key={i}
            ref={(b) => {
              items.current[i] = b;
            }}
            type="button"
            aria-pressed={on}
            onClick={(e) => {
              // a click with no pointer behind it: Enter or Space, or a screen reader
              instant.current = e.detail === 0;
              onChange(o.value);
            }}
            className={`${ITEM} ${itemClassName} transition-colors duration-150 ${on && !ready ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"}`}
          >
            {o.label}
          </button>
        );
      })}
      <div
        ref={pill}
        aria-hidden
        className={`pointer-events-none absolute inset-0 flex rounded-full bg-ink p-0.5 text-bg select-none motion-safe:transition-[clip-path] motion-safe:duration-200 motion-safe:ease-in-out ${ready ? "" : "invisible"}`}
      >
        {options.map((o, i) => (
          <span key={i} className={`${ITEM} ${itemClassName} before:hidden`}>
            {o.label}
          </span>
        ))}
      </div>
    </div>
  );
}
