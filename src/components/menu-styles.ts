/*
  One look for the site's dropdowns (Base UI's Menu and Select): a surface card with a hairline border and a soft
  shadow that scales in from its trigger, rows at least 44px tall, and a mono heading.
*/

/** The positioner sits above the sticky header (z-20). */
export const MENU_POSITIONER = "z-30 outline-none";

export const MENU_POPUP =
  "origin-[var(--transform-origin)] rounded-xl border border-line bg-surface p-1.5 text-ink shadow-[0_8px_30px_var(--shadow)] outline-none transition-[scale,opacity] duration-150 ease-out data-starting-style:scale-[0.97] data-starting-style:opacity-0 data-ending-style:scale-[0.97] data-ending-style:opacity-0 motion-reduce:transition-none";

export const MENU_LABEL = "label px-3 pt-2 pb-1";

// .menu-item (globals.css) drops the site's focus ring: the highlight shows keyboard focus
export const MENU_ITEM =
  "menu-item flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm text-ink-2 outline-none select-none data-highlighted:bg-surface-2 data-highlighted:text-ink";

/** A row's dot: done (grey), here (red) or ahead (faint). */
export const menuDot = (state: "done" | "here" | "ahead") =>
  `size-1.5 shrink-0 rounded-full ${state === "here" ? "bg-signal" : state === "done" ? "bg-ink-3" : "bg-line-strong"}`;
