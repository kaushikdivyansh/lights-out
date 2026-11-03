import type { Metadata } from "next";
import { CarExplorer } from "@/components/car/CarExplorer";
import { ChapterFooter } from "@/components/ChapterFooter";
import { JsonLd } from "@/components/JsonLd";
import { WatchFor } from "@/components/WatchFor";
import { getChapter } from "@/lib/chapters";
import { chapterJsonLd } from "@/lib/structured-data";

const chapter = getChapter("the-car")!;

export const metadata: Metadata = {
  title: "The car",
  description:
    "Take a 2026 Formula 1 car apart as you scroll: front wing, survival cell and halo, power unit, sidepods, floor, rear wing, wheels and brakes.",
  alternates: { canonical: "/the-car" },
};

const watchFor = [
  "The front and rear wings at the start of a long straight. They flick flat into [[straight-mode|Straight Mode]] and snap back as the driver brakes.",
  "Sidepods when two cars run side by side. Every team shapes them differently, and it’s one of the easiest ways to tell the cars apart.",
  "Brake discs at night races. Under heavy braking you can see them glowing orange through the wheels.",
];

export default function TheCarPage() {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-6 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">The car</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          What’s actually inside an F1 car? Scroll down and this one comes apart, piece by piece, with each part
          explained as it goes.
        </p>
      </header>

      <CarExplorer />

      <WatchFor items={watchFor} />
      <ChapterFooter slug="the-car" />
    </article>
  );
}
