"use client";

import { useEffect, useRef, useState } from "react";

/*
  The start procedure: five red lights come on one by one, a second apart.
  After a random pause they all go out together, and the race starts.
  Try it: tap "Go" when the lights go out.
*/

type Phase =
  | { kind: "idle" }
  | { kind: "lighting"; lit: number }
  | { kind: "armed" }
  | { kind: "go"; at: number }
  | { kind: "done"; ms: number }
  | { kind: "jump" }
  | { kind: "late" };

export function StartLights() {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const start = () => {
    clear();
    setPhase({ kind: "lighting", lit: 0 });
    for (let i = 1; i <= 5; i++) timers.current.push(setTimeout(() => setPhase({ kind: "lighting", lit: i }), i * 1000));
    timers.current.push(setTimeout(() => setPhase({ kind: "armed" }), 5000));
    // The lights go out after a random 0.2 to 3 seconds, so nobody can anticipate it.
    const hold = 5000 + 200 + Math.random() * 2800;
    timers.current.push(setTimeout(() => setPhase({ kind: "go", at: performance.now() }), hold));
    timers.current.push(setTimeout(() => setPhase({ kind: "late" }), hold + 3000));
  };

  const react = () => {
    if (phase.kind === "go") {
      clear();
      setPhase({ kind: "done", ms: Math.round(performance.now() - phase.at) });
    } else if (phase.kind === "lighting" || phase.kind === "armed") {
      clear();
      setPhase({ kind: "jump" });
    } else {
      start();
    }
  };

  const lit = phase.kind === "lighting" ? phase.lit : phase.kind === "armed" ? 5 : 0;
  const waiting = phase.kind === "lighting" || phase.kind === "armed" || phase.kind === "go";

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
          {phase.kind === "jump" && "Jump start! You went before the lights went out. In a race, that’s a penalty."}
          {phase.kind === "late" && "The lights went out a while ago. The field has gone without you!"}
        </p>
        <button
          type="button"
          onClick={react}
          className={`h-11 min-w-28 rounded-full px-5 text-sm font-medium transition-[transform,background-color] duration-150 active:scale-[0.97] ${
            waiting ? "bg-signal text-white" : "bg-ink text-bg"
          }`}
        >
          {waiting ? "Go!" : phase.kind === "idle" ? "Start" : "Try again"}
        </button>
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
