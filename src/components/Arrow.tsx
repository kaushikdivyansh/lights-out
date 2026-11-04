import { ArrowLeft, ArrowRight } from "lucide-react";

/*
  An arrow that sits in a line of text. Arrows mean direction or sequence on this site (the next or
  previous chapter, one team becoming another, which way a diagram runs), never "this is a link".

  It is an icon rather than a "→" character because Geist and Saira are loaded with only their Latin
  subset, which has no ← or →, so the characters fell back to Arial: thinner, lower and a different
  shape from the text around them. Sized in em so it follows the text, its line scaling with it (so it
  opts out of the fixed 1.5px every other icon gets from the root layout); `weight` thickens the stroke
  beside heavier type.
*/
type ArrowProps = {
  dir?: "left" | "right";
  weight?: number;
  /** Inside a link with the `group` class: step 2px the way it points when the link is hovered or focused. */
  nudge?: boolean;
  className?: string;
};

// Whole class names, so Tailwind finds them. Hover only applies where there is a real hover (Tailwind
// wraps it in @media (hover: hover)); focus-visible gives keyboard users the same cue.
const NUDGE = {
  right: "transition-transform duration-200 ease-out motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5",
  left: "transition-transform duration-200 ease-out motion-safe:group-hover:-translate-x-0.5 motion-safe:group-focus-visible:-translate-x-0.5",
};

export function Arrow({ dir = "right", weight = 2, nudge = false, className = "" }: ArrowProps) {
  const Icon = dir === "left" ? ArrowLeft : ArrowRight;
  return (
    <Icon
      strokeWidth={weight}
      absoluteStrokeWidth={false}
      className={`inline-block size-[1.1em] shrink-0 align-[-0.2em] ${nudge ? NUDGE[dir] : ""} ${className}`}
    />
  );
}

/**
  Text with an arrow after it (or before it, for dir="left"). The arrow is held to the nearest word so a
  wrapping line never leaves it alone on the next one: Chrome breaks before an inline SVG even after a
  word joiner, so the word and the arrow share a no-wrap span instead.
*/
export function ArrowText({ text, ...arrow }: ArrowProps & { text: string }) {
  if (arrow.dir === "left") {
    const i = text.indexOf(" ");
    const [first, rest] = i < 0 ? [text, ""] : [text.slice(0, i), text.slice(i)];
    return (
      <>
        <span className="whitespace-nowrap">
          <Arrow {...arrow} className={`mr-1 ${arrow.className ?? ""}`} />
          {first}
        </span>
        {rest}
      </>
    );
  }
  const i = text.lastIndexOf(" ");
  return (
    <>
      {text.slice(0, i + 1)}
      <span className="whitespace-nowrap">
        {text.slice(i + 1)}
        <Arrow {...arrow} className={`ml-1 ${arrow.className ?? ""}`} />
      </span>
    </>
  );
}
