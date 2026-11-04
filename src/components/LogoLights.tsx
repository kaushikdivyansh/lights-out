"use client";

import { useEffect, useState } from "react";

/*
  The brand mark: a tiny start-light gantry, five units of two lamps each, run
  like the real thing. The units come on left to right, a second apart; after a
  random 0.2 to 3 second hold they all go out together; a dark beat, and again.

  Real start lights are LEDs, so the lamps snap on and off with no fade. With
  reduced motion the gantry stays lit and never runs (the CSS shows every lamp
  lit, and the effect doesn't start).
*/

const STEP = 1000; // between units coming on, as on the grid
const DARK = 2600; // after lights out, before the next sequence

export function LogoLights() {
  const [lit, setLit] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    const run = (n: number) => {
      setLit(n);
      if (n < 5) timer = setTimeout(() => run(n + 1), n === 0 ? DARK : STEP);
      // after the fifth unit, a hold nobody can anticipate, then lights out
      else timer = setTimeout(() => run(0), 200 + Math.random() * 2800);
    };
    // a short dark beat on first load, so the sequence is seen from its start
    timer = setTimeout(() => run(1), 700);
    return () => clearTimeout(timer);
  }, []);

  return (
    // On a phone the housings are slimmer (41px across, not 53) so the wordmark still fits beside the header's controls.
    <span aria-hidden className="flex gap-[1.5px] sm:gap-[2px]">
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          className="flex flex-col gap-[1.5px] rounded-[2.5px] bg-carbon p-px ring-1 ring-carbon-edge ring-inset sm:gap-[2px] sm:rounded-[3px] sm:p-[2px]"
        >
          <Lamp on={i < lit} />
          <Lamp on={i < lit} />
        </span>
      ))}
    </span>
  );
}

function Lamp({ on }: { on: boolean }) {
  return <span data-on={on || undefined} className="logo-lamp size-[5px] rounded-full" />;
}
