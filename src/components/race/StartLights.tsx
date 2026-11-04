"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";

/*
  The start procedure: five red lights come on one by one, a second apart.
  After a random pause they all go out together, and the race starts.
  Try it: tap "Go" when the lights go out.

  A reaction is timed from the frame the lights went out to the moment the finger, mouse button or key went
  down, not from the click, which only comes when it lifts and would add however long the press was held.
  The best time is kept between visits.
*/

const BEST_KEY = "lights-out:reaction-best";

// The best time, read from storage once and kept here, so it still holds for this visit if storage is unavailable.
let kept: number | null | undefined;
const keptListeners = new Set<() => void>();

function getBest() {
  if (kept === undefined) {
    try {
      const saved = Number(localStorage.getItem(BEST_KEY));
      kept = saved > 0 ? saved : null;
    } catch {
      kept = null;
    }
  }
  return kept;
}

function saveBest(ms: number) {
  kept = ms;
  try {
    localStorage.setItem(BEST_KEY, String(ms));
  } catch {
    // Storage can be unavailable (private mode); the best still shows for this visit.
  }
  keptListeners.forEach((l) => l());
}

function subscribeBest(onChange: () => void) {
  keptListeners.add(onChange);
  return () => keptListeners.delete(onChange);
}

type Phase =
  | { kind: "idle" }
  | { kind: "lighting"; lit: number }
  | { kind: "armed" }
  | { kind: "go" }
  | { kind: "done"; ms: number; best: boolean }
  | { kind: "jump" }
  | { kind: "late" };

export function StartLights() {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // when the lights went out, on the same clock as event timestamps
  const outAt = useRef(0);
  // a press already handled on the way down, so the click that follows it is skipped
  const pressed = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const best = useSyncExternalStore(subscribeBest, getBest, () => null);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(
    () => () => {
      clear();
      clearTimeout(releaseTimer.current);
    },
    [],
  );

  const start = () => {
    clear();
    setPhase({ kind: "lighting", lit: 0 });
    for (let i = 1; i <= 5; i++) timers.current.push(setTimeout(() => setPhase({ kind: "lighting", lit: i }), i * 1000));
    timers.current.push(setTimeout(() => setPhase({ kind: "armed" }), 5000));
    // The lights go out after a random 0.2 to 3 seconds, so nobody can anticipate it.
    const hold = 5000 + 200 + Math.random() * 2800;
    timers.current.push(
      setTimeout(() => {
        outAt.current = performance.now();
        setPhase({ kind: "go" });
        // the frame that shows the lights out, which is when the reader can first see it
        requestAnimationFrame((t) => (outAt.current = t));
      }, hold),
    );
    timers.current.push(setTimeout(() => setPhase({ kind: "late" }), hold + 3000));
  };

  const react = (at: number) => {
    if (phase.kind === "go") {
      clear();
      const ms = Math.max(0, Math.round(at - outAt.current));
      const isBest = best === null || ms < best;
      if (isBest) saveBest(ms);
      setPhase({ kind: "done", ms, best: isBest && best !== null });
    } else if (phase.kind === "lighting" || phase.kind === "armed") {
      clear();
      setPhase({ kind: "jump" });
    } else {
      start();
    }
  };

  const lit = phase.kind === "lighting" ? phase.lit : phase.kind === "armed" ? 5 : 0;
  const waiting = phase.kind === "lighting" || phase.kind === "armed" || phase.kind === "go";

  // A run can't be timed fairly while the reader is looking elsewhere, and a hidden tab slows the timers too, so
  // leaving the page mid-run calls it off and puts the button back to Start rather than coming back to "late".
  useEffect(() => {
    if (!waiting) return;
    const onHide = () => {
      if (!document.hidden) return;
      clear();
      setPhase({ kind: "idle" });
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [waiting]);

  // Only a reaction is taken on the way down. Start and Try again wait for the click, which a finger that lands on the
  // button and then scrolls the page never sends, so scrolling past can't start the lights.
  // Every new press first lets go of the last one, so a press that never got its click can't swallow this one's.
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    pressed.current = false;
    if (!waiting || e.button !== 0) return;
    // keep the release on the button, so the press is always let go of below
    e.currentTarget.setPointerCapture(e.pointerId);
    pressed.current = true;
    react(e.timeStamp);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key !== " " && e.key !== "Enter") || e.repeat) return;
    pressed.current = false;
    if (!waiting) return;
    e.preventDefault();
    pressed.current = true;
    react(e.timeStamp);
  };
  // A click with no press before it: a screen reader activating the button. A click that follows a press is skipped,
  // since the press was the reaction. On a phone that click arrives as its own event some time after the finger lifts,
  // so the press is held until the click takes it, or a second after the release if no click comes (some browsers send
  // none after a cancelled Space), never cleared straight after the release, or the late click would restart the lights.
  const onClick = () => {
    if (pressed.current) pressed.current = false;
    else react(performance.now());
  };
  const release = () => {
    clearTimeout(releaseTimer.current);
    releaseTimer.current = setTimeout(() => (pressed.current = false), 1000);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      {/* The gantry over the grid: five units on a beam, each a pair of red lamps. */}
      <div className="relative bg-rubber px-3 py-6 sm:py-8" role="img" aria-label={`${lit} of 5 start lights on`}>
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-6 -translate-y-1/2 border-y border-carbon-edge bg-carbon" />
        <div className="relative flex justify-center gap-2.5 sm:gap-4">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex flex-col gap-1.5 rounded-md bg-carbon p-1.5 shadow-md ring-1 ring-carbon-edge sm:gap-2 sm:p-2">
              <Lamp on={i < lit} />
              <Lamp on={i < lit} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4">
        {/* two lines reserved, so the longest message doesn't push the page around */}
        <p className="min-h-10 flex-1 basis-56 text-sm text-ink-2" aria-live="polite">
          {phase.kind === "idle" && "Tap start, then tap again the instant the lights go out."}
          {/* said aloud too: the gantry is a picture, so this line is how a screen reader hears the lights go out */}
          {(phase.kind === "lighting" || phase.kind === "armed") && "Wait for it…"}
          {phase.kind === "go" && "Lights out!"}
          {phase.kind === "done" &&
            `${phase.ms} ms. ${phase.ms < 250 ? "F1 drivers react in about 0.2 seconds. You’d be right in the mix." : "F1 drivers react in about 0.2 seconds. Try again?"}`}
          {/* seen in the best time beside the button, which lights up; said here, where it's heard */}
          {phase.kind === "done" && phase.best && <span className="sr-only"> A new best.</span>}
          {phase.kind === "jump" && "Jump start! You went before the lights went out. In a race, that’s a penalty."}
          {phase.kind === "late" && "The lights went out a while ago. The field has gone without you!"}
        </p>
        {/* On a phone the button gets its own line, centred, with the best time under it; from sm up they sit side by side. */}
        <div className="flex w-full flex-col-reverse items-center gap-2 sm:w-auto sm:flex-row sm:gap-4">
          {/* Room kept for the widest it can be (a best of up to 2999 ms), before there is one and after, so a new best
              never pushes the button along: the time sits over an invisible widest one in the same cell. */}
          <p className="label tnum grid justify-items-center sm:justify-items-end">
            <span aria-hidden className="invisible col-start-1 row-start-1">
              Best 0000 ms
            </span>
            <span
              className={`col-start-1 row-start-1 transition-colors duration-150 ${best === null ? "invisible" : ""} ${phase.kind === "done" && phase.best ? "text-signal" : ""}`}
            >
              Best {best} ms
            </span>
          </p>
          <button
            type="button"
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
            onPointerUp={release}
            onPointerCancel={release}
            onKeyUp={release}
            onClick={onClick}
            className={`h-11 min-w-28 rounded-full px-5 text-sm font-medium transition-[transform,background-color] duration-150 active:scale-[0.97] ${
              waiting ? "bg-signal text-white" : "bg-ink text-bg"
            }`}
          >
            {waiting ? "Go!" : phase.kind === "idle" ? "Start" : "Try again"}
          </button>
        </div>
      </div>
    </div>
  );
}

/*
  One lamp: a cluster of LEDs behind a lens, with a hood over the top to shade
  it from the sun. Unlit, the LEDs still show faintly red. Real start lights
  are LEDs, so they snap on and off with no fade.
*/
const LEDS = "0 0 / 4px 4px";
function Lamp({ on }: { on: boolean }) {
  return (
    <span
      className="relative size-8 overflow-hidden rounded-full sm:size-10"
      style={
        on
          ? {
              background: `radial-gradient(circle, oklch(0.82 0.15 40) 0 0.8px, transparent 1.4px) ${LEDS}, radial-gradient(circle at 50% 55%, oklch(0.7 0.23 32), var(--lamp-red) 75%)`,
              boxShadow: "0 0 22px color-mix(in oklch, var(--lamp-red) 75%, transparent)",
            }
          : { background: `radial-gradient(circle, color-mix(in oklch, var(--lamp-red) 25%, var(--carbon-edge)) 0 0.8px, transparent 1.4px) ${LEDS}, var(--rubber)` }
      }
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-rubber to-transparent" />
    </span>
  );
}
