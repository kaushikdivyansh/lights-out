"use client";

import { Select } from "@base-ui/react/select";
import { MENU_ITEM, MENU_LABEL, MENU_POPUP, MENU_POSITIONER, menuDot } from "@/components/menu-styles";
import { isRun, raceDay } from "@/lib/calendar";
import type { Track } from "@/lib/tracks";

/**
 * The round chooser, in the same style as the header's section menu: each round with a dot (grey once raced, red
 * for the one showing, faint while still to come) and its date. Base UI's Select does the rest: keyboard, typing to
 * jump, placement and screen-reader roles.
 */
export function RoundPicker({ rounds, value, onChange }: { rounds: Track[]; value: number; onChange: (k: number) => void }) {
  const t = rounds[value];
  const items = rounds.map((r) => ({ value: r.slug, label: `${r.round}. ${r.grandPrix}` }));

  return (
    <Select.Root items={items} value={t.slug} onValueChange={(slug) => onChange(rounds.findIndex((r) => r.slug === slug))}>
      <Select.Trigger
        aria-label="Round"
        className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full border border-line-strong bg-surface px-4 text-left text-base transition-colors hover:bg-surface-2 data-popup-open:bg-surface-2"
      >
        <Select.Value className="min-w-0 truncate" />
        <span className="label tnum ml-auto shrink-0">{raceDay(t.date)}</span>
        <Select.Icon className="shrink-0 text-ink-3">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="block">
            <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          </svg>
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        {/* drops below the button like the header menu, rather than over it like a macOS menu */}
        <Select.Positioner alignItemWithTrigger={false} sideOffset={8} align="start" collisionPadding={12} className={MENU_POSITIONER}>
          <Select.Popup className={`${MENU_POPUP} w-[max(var(--anchor-width),18rem)] max-w-[calc(100vw-24px)]`}>
            <p className={MENU_LABEL}>The {t.date.slice(0, 4)} calendar</p>
            <Select.List className="max-h-[calc(var(--available-height)-3rem)] scroll-py-1.5 overflow-y-auto overscroll-contain">
              {rounds.map((r, k) => (
                // typing jumps by the grand prix's name, not its number
                <Select.Item key={r.slug} value={r.slug} label={r.grandPrix} className={MENU_ITEM}>
                  <span aria-hidden className={menuDot(k === value ? "here" : isRun(r) ? "done" : "ahead")} />
                  <Select.ItemText className="min-w-0 truncate">
                    {r.round}. {r.grandPrix}
                  </Select.ItemText>
                  <span className="label tnum ml-auto shrink-0">
                    {!isRun(r) && <span className="sr-only">To come, </span>}
                    {raceDay(r.date)}
                  </span>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
