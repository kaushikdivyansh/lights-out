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
 * compound colour, on a transparent background with its shadow, so one image sits
 * on any card in either theme. Decorative by default: every tyre on the site sits
 * next to a text label saying what it is.
 */
export function TyreRender({ name, alt = "", className = "" }: { name: TyreRenderName; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebPs, no optimisation needed
    <img src={`/tyres/${name}.webp`} width={320} height={320} alt={alt} loading="lazy" decoding="async" className={`h-auto ${className}`} />
  );
}
