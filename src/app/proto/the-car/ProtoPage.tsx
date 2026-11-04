import { ProtoExplorer } from "./ProtoExplorer";

/** PROTOTYPE: /the-car's opening and scroll story, with the stage swapped. */
export function ProtoPage({ stage }: { stage: "frames" | "3d" }) {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="max-w-2xl pt-16 pb-6 sm:pt-24">
        <p className="label">Prototype · {stage === "3d" ? "live 3D" : "pre-rendered frames"}</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">The car</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          What’s inside an F1 car? Scroll down and this one comes apart, piece by piece, with a few lines on each part as
          it goes.
        </p>
      </header>
      <ProtoExplorer stage={stage} />
      <div className="h-[40svh]" />
    </article>
  );
}
