/** A tyre seen from the side, with its compound colour on the sidewall. */
export function TyreIcon({ color, size = 28, dim = false }: { color: string; size?: number; dim?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-16 -16 32 32" aria-hidden style={{ opacity: dim ? 0.35 : 1 }}>
      <circle r="15.5" fill="var(--carbon)" />
      <circle r="11" fill="none" stroke={color} strokeWidth="2.2" />
      <circle r="8.2" fill="var(--carbon-edge)" />
      <circle r="3" fill="var(--carbon)" />
    </svg>
  );
}

export const TYRE_COLOR = {
  soft: "var(--tyre-soft)",
  medium: "var(--tyre-medium)",
  hard: "var(--tyre-hard)",
  inter: "var(--tyre-inter)",
  wet: "var(--tyre-wet)",
} as const;

export type TyreRenderName = "soft" | "medium" | "hard" | "plain" | "inter" | "wet";

/**
 * A rendered tyre (blender/render_tyres.py): the same wheel as on the car, in a
 * compound colour. Each theme has its own image, laid over that theme's card
 * colour, and CSS shows the one in effect. Decorative by default: every tyre on
 * the site sits next to a text label saying what it is.
 */
export function TyreRender({ name, alt = "", className = "" }: { name: TyreRenderName; alt?: string; className?: string }) {
  return (
    <>
      {(["light", "dark"] as const).map((theme) => (
        // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebPs, no optimisation needed
        <img
          key={theme}
          src={`/tyres/${theme}/${name}.webp`}
          width={480}
          height={480}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={`${theme === "light" ? "when-light" : "when-dark"} h-auto ${className}`}
        />
      ))}
    </>
  );
}
