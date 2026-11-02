/*
  A lightweight top-down F1 car for graphics where cars are small or many: the
  safety-car oval (eleven moving at once) and the pit stop. Same proportions as
  the detailed car in corners/Car.tsx (metres, nose along +x), but only flat
  fills: no gradients, patterns, colour mixing or shadows, which are what make
  a browser slow to repaint when they move every frame.
*/

const CARBON = "var(--carbon)";
const TYRE = "var(--rubber)";

// Pirelli 2026 sizes: front 0.705 m tall by 0.28 m wide, rear 0.71 m by 0.375 m.
const TYRES = [
  { x: 1.55, y: 0.81, l: 0.7, w: 0.28 },
  { x: -1.85, y: 0.7625, l: 0.71, w: 0.375 },
];

export function MiniCar({ livery = "var(--car)" }: { livery?: string }) {
  return (
    <g>
      {TYRES.flatMap((t) =>
        [-1, 1].map((s) => <rect key={`${t.x}${s}`} x={t.x - t.l / 2} y={s * t.y - t.w / 2} width={t.l} height={t.w} rx="0.08" fill={TYRE} />),
      )}
      {/* floor */}
      <path
        d="M1.08 -0.36 L0.78 -0.7 L-1.36 -0.7 L-1.47 -0.56 L-2.24 -0.5 L-2.3 -0.3 L-2.3 0.3 L-2.24 0.5 L-1.47 0.56 L-1.36 0.7 L0.78 0.7 L1.08 0.36 Z"
        fill={CARBON}
      />
      {/* nose, chassis and sidepods in the team colour */}
      <path
        d="M2.45 -0.08 C1.9 -0.12 1.4 -0.2 0.9 -0.26 L0.55 -0.62 L-0.6 -0.62 C-1.2 -0.5 -1.7 -0.28 -2.05 -0.16 L-2.05 0.16 C-1.7 0.28 -1.2 0.5 -0.6 0.62 L0.55 0.62 L0.9 0.26 C1.4 0.2 1.9 0.12 2.45 0.08 Z"
        // a style, not an attribute: team colours are light-dark() pairs
        style={{ fill: livery }}
      />
      {/* front wing, rear wing and the cockpit with the driver's helmet */}
      <rect x="2.2" y="-0.86" width="0.28" height="1.72" rx="0.04" fill={CARBON} />
      <rect x="-2.5" y="-0.52" width="0.28" height="1.04" rx="0.03" fill={CARBON} />
      <ellipse cx="0.25" cy="0" rx="0.36" ry="0.19" fill={TYRE} />
      <circle cx="0.15" cy="0" r="0.11" fill="var(--coast)" />
    </g>
  );
}
