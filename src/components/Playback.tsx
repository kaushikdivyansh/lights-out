"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/*
  One clock and one button for every animation on the site.

  Two kinds of graphic use them. Loops (the corner, the handling demo, the
  safety-car oval) run by themselves and get a small icon button to pause.
  Stories (the pit stop, qualifying, driving styles) play once and wait for
  Play, with a labelled button. Either way the clock only runs while the
  graphic is on screen, and with reduced motion nothing starts by itself.
  The graphic rests on its most telling frame until the reader presses Play.
*/

type Options = {
  /** Start playing by itself, as loops do (never with reduced motion). */
  autoplay?: boolean;
  /** Called every frame while running with the seconds since the last one. Return false at the end of a story. */
  onFrame: (dt: number) => boolean | void;
};

export function usePlayback<T extends Element = HTMLDivElement>({ autoplay = false, onFrame }: Options) {
  const reduced = useReducedMotion() ?? false;
  const ref = useRef<T>(null);
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? (autoplay && !reduced);
  const [inView, setInView] = useState(false);

  // the latest callback, without restarting the loop every render
  const frame = useRef(onFrame);
  useEffect(() => {
    frame.current = onFrame;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = playing && inView;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = -1;
    const tick = (now: number) => {
      // capped, so a dropped frame or a stall doesn't jump the animation
      const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      if (frame.current(dt) === false) {
        setChoice(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  return { ref, playing, running, reduced, setPlaying: setChoice };
}

type Labels = { play: string; pause: string; replay?: string };

/**
 * The play/pause button. Without labels it is a small outlined icon, for loops
 * that run by themselves; with labels it is the graphic's main button.
 */
export function PlayButton({ playing, ended = false, onClick, labels }: { playing: boolean; ended?: boolean; onClick: () => void; labels?: Labels }) {
  const icon = playing ? <PauseIcon /> : ended ? <ReplayIcon /> : <PlayIcon />;
  if (!labels)
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={playing ? "Pause animation" : ended ? "Replay animation" : "Play animation"}
        className="relative grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-ink-2 transition-[color,transform] duration-150 before:absolute before:-inset-1.5 before:content-[''] hover:text-ink active:scale-[0.94]"
      >
        {icon}
      </button>
    );
  const states = [
    [<PlayIcon key="i" />, labels.play],
    [<PauseIcon key="i" />, labels.pause],
    [<ReplayIcon key="i" />, labels.replay ?? labels.play],
  ] as const;
  const shown = playing ? 1 : ended ? 2 : 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative grid h-8 shrink-0 rounded-full bg-ink px-4 text-xs font-medium text-bg transition-transform duration-150 before:absolute before:-inset-1.5 before:content-[''] active:scale-[0.97]"
    >
      {/* every state stacked in one cell, so the button is as wide as the longest and never changes size */}
      {states.map(([stateIcon, text], i) => (
        <span key={i} className={`col-start-1 row-start-1 flex items-center justify-center gap-2 ${i === shown ? "" : "invisible"}`}>
          {stateIcon}
          {text}
        </span>
      ))}
    </button>
  );
}

// Play and pause are solid shapes, so no line: drawn round them it made play a blob and closed the gap
// between the pause bars at this size. Lucide's play already has rounded corners. Play sits half a pixel
// right: Lucide draws it left of centre (its weight 0.76px left at 11px), and a triangle centred
// exactly looks left-heavy anyway.
function PlayIcon() {
  return <Play size={11} strokeWidth={0} fill="currentColor" className="translate-x-[0.5px]" />;
}

function PauseIcon() {
  return <Pause size={11} strokeWidth={0} fill="currentColor" />;
}

function ReplayIcon() {
  return <RotateCcw size={10} />;
}
