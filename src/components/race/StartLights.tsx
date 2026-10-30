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
      <div className="flex justify-center gap-3 bg-[#0c0c0e] px-4 py-6 sm:gap-5" role="img" aria-label={`${lit} of 5 start lights on`}>
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-lg bg-[#1a1a1e] p-2 sm:p-2.5">
            {[0, 1].map((row) => (
              <span
                key={row}
                className="size-7 rounded-full transition-[background-color,box-shadow] duration-75 sm:size-9"
                style={
                  i < lit
                    ? { background: "oklch(0.62 0.24 27)", boxShadow: "0 0 18px oklch(0.62 0.24 27 / 0.7)" }
                    : { background: "#2a2a2f" }
                }
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4">
        {/* two lines reserved, so the longest message doesn't push the page around */}
        <p className="min-h-10 flex-1 basis-56 text-sm text-ink-2" aria-live="polite">
          {phase.kind === "idle" && "Tap start, then tap again the instant the lights go out."}
          {waiting && "Wait for it…"}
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
