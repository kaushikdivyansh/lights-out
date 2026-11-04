"use client";

import { Menu } from "@base-ui/react/menu";
import { ChevronUp } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { MENU_ITEM, MENU_LABEL, MENU_POPUP, MENU_POSITIONER, menuDot } from "@/components/menu-styles";
import { RichText } from "@/components/RichText";
import { CLIP_FRAMES, FRAMES_PER_STEP, carSteps } from "@/lib/car-parts";
import { SPLIT_MEDIA } from "@/lib/media";
import { CarFrames, type FramesHandle } from "./CarFrames";

/*
  Scrollytelling: the text steps scroll normally while the car stays pinned
  beside them (above them on a phone held upright). The step under the reading line is the
  active one. The car holds that step's pose while it is read, then plays the
  frames into the next pose over the last part of the step, so scrolling back
  and forth scrubs the car apart and together. Nothing is hijacked: scrolling is
  ordinary page scrolling.
*/

/** The reading line. On an upright phone the car sits on top, so it is the middle of the space below it. */
function readingLine(stage: HTMLElement | null) {
  const stacked = !window.matchMedia(SPLIT_MEDIA).matches;
  const bottom = stage?.getBoundingClientRect().bottom ?? 0;
  return stacked ? (bottom + window.innerHeight) / 2 : window.innerHeight / 2;
}

/** How far through a step (0 to 1) the car starts moving to the next pose. */
const HOLD = 0.55;
const CLIP_MS = 400;

export function CarExplorer() {
  const reduced = useReducedMotion() ?? false;
  const [active, setActive] = useState(0);
  const [straightMode, setStraightMode] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);
  const frames = useRef<FramesHandle>(null);
  // the frame the scroll position asks for, and whether that is a step's pose
  const scrollFrame = useRef({ index: 0, atPose: true });
  const clipValue = useRef(0);
  // a wing mode chosen on a step that is not active yet, applied once it is
  const [pendingMode, setPendingMode] = useState<{ step: number; straight: boolean } | null>(null);

  // Map the scroll position to the active step and a frame of the sequence.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = readingLine(stageRef.current);
      const tops = stepRefs.current.map((el) => el?.getBoundingClientRect().top ?? Infinity);
      let step = 0;
      tops.forEach((top, i) => {
        if (top < line) step = i;
      });
      let t = 0;
      if (step < tops.length - 1) {
        const through = (line - tops[step]) / (tops[step + 1] - tops[step]);
        t = Math.min(1, Math.max(0, (through - HOLD) / (1 - HOLD)));
      }
      if (reduced) t = 0;
      const index = (step + t) * FRAMES_PER_STEP;
      scrollFrame.current = { index, atPose: t === 0 };
      setActive((a) => (a === step ? a : step));
      if (!(t === 0 && carSteps[step].aeroToggle && clipValue.current > 0)) frames.current?.frame(index);
      // name the parts only while the step's pose holds; they'd trail behind a moving car
      frames.current?.labels(t === 0 ? carSteps[step].id : null);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  // A new step starts in Corner Mode, as the real car does under braking, unless
  // the reader picked a mode on it before it became active.
  const [prevActive, setPrevActive] = useState(active);
  if (prevActive !== active) {
    setPrevActive(active);
    // (scrolling there passes through the steps in between, so wait for it)
    if (pendingMode?.step === active) {
      setStraightMode(pendingMode.straight);
      setPendingMode(null);
    } else {
      setStraightMode(false);
    }
  }

  /*
    Go to a step: far enough through it that its text is in view (it sits in the middle of the
    step, which on a phone is below the reading line), but short of HOLD, so the car is holding
    that step's pose when it gets there.
  */
  const goTo = (stepIndex: number) => {
    const el = stepRefs.current[stepIndex];
    if (!el) return;
    const next = stepRefs.current[stepIndex + 1];
    const top = el.getBoundingClientRect().top;
    const span = next ? next.getBoundingClientRect().top - top : el.offsetHeight;
    const y = window.scrollY + top - readingLine(stageRef.current) + span * (HOLD - 0.1);
    window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
  };

  const chooseMode = (stepIndex: number, straight: boolean) => {
    if (stepIndex === active) {
      setStraightMode(straight);
      return;
    }
    // Go to that step first, so the car shows its wing.
    setPendingMode({ step: stepIndex, straight });
    goTo(stepIndex);
  };

  const step = carSteps[active];

  // Play the active step's wing clip towards the chosen mode.
  useEffect(() => {
    if (!step.aeroToggle) {
      clipValue.current = 0;
      return;
    }
    const target = straightMode ? 1 : 0;
    const from = clipValue.current;
    if (from === target) return;
    const show = (v: number) => {
      clipValue.current = v;
      // any point along the clip: the frame player blends between its eight frames
      if (scrollFrame.current.atPose) frames.current?.clip(step.id, v * (CLIP_FRAMES - 1));
      if (v === 0) frames.current?.frame(scrollFrame.current.index);
    };
    if (reduced) {
      show(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / CLIP_MS);
      const eased = 1 - (1 - p) ** 3;
      show(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [straightMode, step, reduced]);

  // the text column: up to 24rem, and under half the width on a sideways phone so the car gets the rest
  return (
    <div className="split:grid split:grid-cols-[minmax(0,min(24rem,45%))_1fr] split:gap-10">
      {/* the pinned stage: first in the DOM so it sits on top on a phone */}
      <div
        ref={stageRef}
        className="sticky top-14 z-10 -mx-4 h-[46svh] border-b border-line bg-bg sm:-mx-6 split:order-2 split:mx-0 split:h-[calc(100svh-3.5rem)] split:border-b-0"
      >
        <CarFrames ref={frames} />
        {/* the step being read, and every part to jump to: the story's index */}
        <Menu.Root modal={false}>
          {/* a backing of the page colour keeps the label readable where the car runs under it (on a sideways phone the
              car's square fills the stage's height); over plain page it doesn't show */}
          <Menu.Trigger
            aria-label={`Part ${active + 1} of ${carSteps.length}: ${step.title}. Jump to another part`}
            className="label tnum absolute bottom-2 left-1 flex h-11 items-center gap-2.5 rounded-full bg-bg/80 px-3 backdrop-blur-sm hover:bg-surface-2 hover:text-ink data-popup-open:bg-surface-2 data-popup-open:text-ink sm:left-3 split:bottom-5 split:-left-3"
          >
            {String(active + 1).padStart(2, "0")} / {String(carSteps.length).padStart(2, "0")} · {step.title}
            <ChevronUp size={12} className="shrink-0" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="top" sideOffset={8} align="start" collisionPadding={12} className={MENU_POSITIONER}>
              <Menu.Popup className={`${MENU_POPUP} max-h-[var(--available-height)] w-72 max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain`}>
                <Menu.Group>
                  <Menu.GroupLabel className={MENU_LABEL}>The parts</Menu.GroupLabel>
                  {carSteps.map((s, i) => (
                    <Menu.Item key={s.id} onClick={() => goTo(i)} className={`${MENU_ITEM} ${i === active ? "text-ink" : ""}`}>
                      <span aria-hidden className={menuDot(i === active ? "here" : i < active ? "done" : "ahead")} />
                      <span className="label tnum">{String(i + 1).padStart(2, "0")}</span>
                      {s.title}
                    </Menu.Item>
                  ))}
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>

      <ol className="relative split:order-1">
        {carSteps.map((s, i) => {
          const on = i === active;
          return (
            <li
              key={s.id}
              ref={(el) => {
                stepRefs.current[i] = el;
              }}
              className="flex min-h-[78svh] items-center py-10 first:pt-14 last:min-h-[90svh]"
            >
              {/* the steps not being read step back to the faint ink, which still reads at 4.5:1 (an opacity fade didn't) */}
              <div>
                <p className="label tnum">{String(i + 1).padStart(2, "0")}</p>
                <h2 className={`mt-3 font-display text-3xl font-semibold tracking-[-0.01em] transition-colors duration-300 ${on ? "text-ink" : "text-ink-3"}`}>
                  {s.title}
                </h2>
                <p className={`mt-4 leading-relaxed text-pretty transition-colors duration-300 ${on ? "text-ink-2" : "text-ink-3"}`}>
                  <RichText text={s.body} />
                </p>
                {s.aeroToggle && (
                  <div
                    role="group"
                    aria-label="Wing mode"
                    // keep a focused toggle clear of the pinned car on a phone
                    className="mt-6 inline-flex scroll-mt-[calc(46svh+5rem)] scroll-mb-8 rounded-full border border-line-strong p-0.5 split:scroll-mt-24"
                  >
                    {(
                      [
                        [false, "Corner Mode"],
                        [true, "Straight Mode"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={(on && straightMode) === value}
                        onClick={() => chooseMode(i, value)}
                        className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                          (on && straightMode) === value ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
