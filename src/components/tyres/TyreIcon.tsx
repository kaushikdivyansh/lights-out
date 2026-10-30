/** A tyre seen from the side, with its compound colour on the sidewall. */
export function TyreIcon({ color, size = 28, dim = false }: { color: string; size?: number; dim?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-16 -16 32 32" aria-hidden style={{ opacity: dim ? 0.35 : 1 }}>
      <circle r="15.5" fill="#141417" />
      <circle r="11" fill="none" stroke={color} strokeWidth="2.2" />
      <circle r="8.2" fill="#2b2b31" />
      <circle r="3" fill="#141417" />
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
