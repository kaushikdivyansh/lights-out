"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** PROTOTYPE chrome: flip between the two versions at the same scroll position. */
export function Switcher() {
  const path = usePathname();
  return (
    <nav
      aria-label="Prototype version"
      className="fixed right-4 bottom-4 z-50 flex rounded-full border border-line-strong bg-surface p-0.5 text-xs font-medium shadow-sm"
    >
      {(
        [
          ["/proto/the-car/frames", "Frames"],
          ["/proto/the-car/3d", "3D"],
        ] as const
      ).map(([href, label]) => {
        const on = path === href;
        return (
          <Link
            key={href}
            href={href}
            scroll={false}
            aria-current={on ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 transition-colors duration-150 ${on ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
