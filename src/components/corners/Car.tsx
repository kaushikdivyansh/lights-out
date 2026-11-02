import type { Ref } from "react";
import { season } from "@/lib/season";

/*
  A top-down 2026-spec F1 car in metres, nose pointing along +x, drawn to the
  2026 regulations: 3,400 mm wheelbase, 1,900 mm wide, narrower tyres and a
  narrower front wing.

  The front wheels and brake glow are refs so the animation loop can steer and
  light them without re-rendering. The active-aero flaps read a CSS variable,
  --aero (0 = Corner Mode, 1 = Straight Mode), set on any ancestor.

  Lighting is baked into gradients from the top-left, so the car looks rounded.
*/

export const CAR_LENGTH = 4.98;

const FRONT_AXLE = 1.55;
const REAR_AXLE = FRONT_AXLE - season.car.wheelbaseMm / 1000;
const HALF_WIDTH = season.car.widthMm / 2000;
const FRONT_TYRE = { width: 0.28, diameter: 0.7 };
const REAR_TYRE = { width: 0.375, diameter: 0.72 };

/** Contact-patch centres in car space, for drawing skid marks. */
export const WHEELS = {
  front: { x: FRONT_AXLE, y: HALF_WIDTH - FRONT_TYRE.width / 2 },
  rear: { x: REAR_AXLE, y: HALF_WIDTH - REAR_TYRE.width / 2 },
};

const CARBON = "#101013";
const CARBON_EDGE = "#24242a";
const ACCENT = "var(--signal)";

type Props = {
  /** Unique per instance: the car's gradients and patterns are ids in the page. */
  uid: string;
  leftWheel?: Ref<SVGGElement>;
  rightWheel?: Ref<SVGGElement>;
  brakeGlow?: Ref<SVGGElement>;
  /**
   * Paint the bodywork in a team colour (any CSS colour). The lighting is kept by
   * mixing the colour towards black and white. Without it, the site's own white
   * and red car.
   */
  livery?: string;
};

/** The body and accent gradients' stops: offset and colour. */
function liveryStops(livery: string | undefined) {
  if (!livery) {
    return {
      body: [
        [0, "oklch(0.6 0.005 270)"],
        [0.28, "oklch(0.9 0.004 270)"],
        [0.42, "oklch(0.99 0.002 270)"],
        [0.62, "oklch(0.86 0.004 270)"],
        [1, "oklch(0.5 0.006 270)"],
      ],
      accent: [
        [0, "oklch(0.45 0.17 27)"],
        [0.4, "oklch(0.7 0.21 27)"],
        [1, "oklch(0.4 0.15 27)"],
      ],
    } as const;
  }
  const mix = (amount: number, toward: "black" | "white") => `color-mix(in oklch, ${livery}, ${toward} ${amount}%)`;
  return {
    body: [
      [0, mix(45, "black")],
      [0.28, mix(8, "white")],
      [0.42, mix(30, "white")],
      [0.62, livery],
      [1, mix(50, "black")],
    ],
    // the accent goes dark on a team car, like the carbon and sponsor panels on real liveries
    accent: [
      [0, "#0c0c0e"],
      [0.4, "#2a2a30"],
      [1, "#0c0c0e"],
    ],
  } as const;
}

export function Car({ uid, leftWheel, rightWheel, brakeGlow, livery }: Props) {
  const id = (name: string) => `${uid}-car-${name}`;
  const stops = liveryStops(livery);
  const url = (name: string) => `url(#${id(name)})`;
  const frontY = HALF_WIDTH - FRONT_TYRE.width / 2;
  const rearY = HALF_WIDTH - REAR_TYRE.width / 2;

  return (
    <g>
      <defs>
        {/* bodywork: rounded, lit from the top-left */}
        <linearGradient id={id("body")} gradientUnits="userSpaceOnUse" x1="0" y1="-0.7" x2="0" y2="0.7">
          {stops.body.map(([offset, color]) => (
            <stop key={offset} offset={offset} style={{ stopColor: color }} />
          ))}
        </linearGradient>
        <linearGradient id={id("accent")} gradientUnits="userSpaceOnUse" x1="0" y1="-0.7" x2="0" y2="0.7">
          {stops.accent.map(([offset, color]) => (
            <stop key={offset} offset={offset} style={{ stopColor: color }} />
          ))}
        </linearGradient>
        <linearGradient id={id("tyre")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#060607" />
          <stop offset="0.45" stopColor="#26262b" />
          <stop offset="1" stopColor="#060607" />
        </linearGradient>
        <pattern id={id("carbon")} width="0.06" height="0.06" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="0.06" height="0.06" fill={CARBON} />
          <rect width="0.03" height="0.03" fill="#18181d" />
          <rect x="0.03" y="0.03" width="0.03" height="0.03" fill="#18181d" />
        </pattern>
      </defs>

      {/* soft shadow */}
      <g transform="translate(0.2 0.26)" fill="black">
        <ellipse rx="2.75" ry="1.25" opacity="0.14" />
        <ellipse rx="2.45" ry="0.98" opacity="0.22" />
      </g>

      {/* suspension: wishbones and pushrods */}
      <g stroke={CARBON_EDGE} strokeWidth="0.05" strokeLinecap="round">
        {[-1, 1].map((s) => (
          <path
            key={s}
            d={`M${FRONT_AXLE} ${s * 0.68} L1.15 ${s * 0.19} M${FRONT_AXLE - 0.08} ${s * 0.68} L0.82 ${s * 0.24} M${REAR_AXLE} ${s * 0.58} L-1.42 ${s * 0.24} M${REAR_AXLE - 0.12} ${s * 0.58} L-1.98 ${s * 0.14}`}
          />
        ))}
      </g>

      {/* floor: 150 mm narrower than before, with the diffuser behind the rear axle */}
      <path
        d="M1.08 -0.36 L0.78 -0.7 L-1.36 -0.7 L-1.47 -0.56 L-2.24 -0.5 L-2.3 -0.3 L-2.3 0.3 L-2.24 0.5 L-1.47 0.56 L-1.36 0.7 L0.78 0.7 L1.08 0.36 Z"
        fill={url("carbon")}
        stroke={CARBON_EDGE}
        strokeWidth="0.02"
      />

      {/* brake glow: carbon discs run hot enough to glow under heavy braking */}
      <g ref={brakeGlow} opacity="0">
        {[
          [FRONT_AXLE, -0.64],
          [FRONT_AXLE, 0.64],
          [REAR_AXLE, -0.55],
          [REAR_AXLE, 0.55],
        ].map(([x, y]) => (
          <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>
            <circle r="0.3" fill="oklch(0.72 0.2 45)" opacity="0.35" />
            <circle r="0.13" fill="oklch(0.86 0.16 70)" />
          </g>
        ))}
      </g>

      {/* rear tyres */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${REAR_AXLE} ${s * rearY})`}>
          <Tyre {...REAR_TYRE} fill={url("tyre")} />
        </g>
      ))}

      {/* front wheels, steered from the animation loop */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${FRONT_AXLE} ${s * frontY})`}>
          <g ref={s < 0 ? leftWheel : rightWheel}>
            <Tyre {...FRONT_TYRE} fill={url("tyre")} />
          </g>
        </g>
      ))}

      {/* sidepods, with the deep undercut and Coke-bottle taper */}
      <path
        d="M0.66 -0.3 C0.66 -0.6 0.5 -0.66 0.26 -0.66 C-0.1 -0.66 -0.5 -0.6 -0.9 -0.44 C-1.3 -0.3 -1.7 -0.22 -2.08 -0.13 L-2.08 0.13 C-1.7 0.22 -1.3 0.3 -0.9 0.44 C-0.5 0.6 -0.1 0.66 0.26 0.66 C0.5 0.66 0.66 0.6 0.66 0.3 Z"
        fill={url("body")}
      />
      {/* livery sweep along the sidepods */}
      <path
        d="M0.5 -0.62 C0.1 -0.6 -0.5 -0.5 -1.2 -0.3 L-1.2 -0.2 C-0.6 -0.38 0 -0.48 0.5 -0.5 Z M0.5 0.62 C0.1 0.6 -0.5 0.5 -1.2 0.3 L-1.2 0.2 C-0.6 0.38 0 0.48 0.5 0.5 Z"
        fill={url("accent")}
      />
      {/* sidepod inlets */}
      <path d="M0.66 -0.34 L0.62 -0.62 L0.5 -0.64 L0.54 -0.34 Z M0.66 0.34 L0.62 0.62 L0.5 0.64 L0.54 0.34 Z" fill={CARBON} />

      {/* nose and monocoque */}
      <path
        d="M2.5 0 C2.5 -0.06 2.42 -0.09 2.3 -0.1 L1.4 -0.17 L0.95 -0.24 L0.55 -0.3 L-0.2 -0.3 L-0.2 0.3 L0.55 0.3 L0.95 0.24 L1.4 0.17 L2.3 0.1 C2.42 0.09 2.5 0.06 2.5 0 Z"
        fill={url("body")}
      />
      <path d="M2.5 0 C2.5 -0.06 2.42 -0.09 2.3 -0.1 L2.05 -0.12 L2.05 0.12 L2.3 0.1 C2.42 0.09 2.5 0.06 2.5 0 Z" fill={url("accent")} />

      {/* engine cover, airbox and the shark-fin spine */}
      <path d="M0.1 -0.2 C-0.6 -0.18 -1.5 -0.11 -2.12 -0.07 L-2.12 0.07 C-1.5 0.11 -0.6 0.18 0.1 0.2 Z" fill={url("body")} />
      <ellipse cx="-0.12" cy="0" rx="0.13" ry="0.1" fill={CARBON} />
      <path d="M-0.35 -0.02 L-2.1 -0.02 L-2.1 0.02 L-0.35 0.02 Z" fill={ACCENT} />

      {/* cockpit, helmet, halo and mirrors */}
      <ellipse cx="0.28" cy="0" rx="0.36" ry="0.2" fill="#070708" />
      <circle cx="0.17" cy="0" r="0.125" fill="var(--coast)" />
      <path d="M0.11 -0.06 L0.25 -0.06" stroke="#070708" strokeWidth="0.05" strokeLinecap="round" />
      <path
        d="M0.72 0 L0.64 0 M0.66 0 C0.64 -0.22 0.5 -0.29 0.28 -0.29 L-0.08 -0.27 M0.66 0 C0.64 0.22 0.5 0.29 0.28 0.29 L-0.08 0.27"
        stroke={CARBON_EDGE}
        strokeWidth="0.07"
        fill="none"
        strokeLinecap="round"
      />
      {[-1, 1].map((s) => (
        <g key={s}>
          <path d={`M0.52 ${s * 0.3} L0.5 ${s * 0.46}`} stroke={CARBON_EDGE} strokeWidth="0.03" />
          <ellipse cx="0.5" cy={s * 0.5} rx="0.05" ry="0.09" fill={CARBON} stroke="oklch(0.7 0 0)" strokeWidth="0.015" />
        </g>
      ))}

      {/* front wing: 100 mm narrower for 2026, with a two-element active flap */}
      <path d="M2.46 -0.86 L2.46 0.86 L2.3 0.86 L2.3 -0.86 Z" fill={url("body")} />
      <g style={{ transform: "translateX(calc(var(--aero, 0) * -0.045px))" }}>
        <FlapPair x={2.16} chord={0.1} span={[0.24, 0.86]} />
      </g>
      <g style={{ transform: "translateX(calc(var(--aero, 0) * -0.09px))" }}>
        <FlapPair x={2.03} chord={0.09} span={[0.26, 0.86]} />
      </g>
      {[-1, 1].map((s) => (
        <path key={s} d={`M2.47 ${s * 0.86} L2.0 ${s * 0.86} L2.0 ${s * 0.9} L2.47 ${s * 0.9} Z`} fill={url("accent")} />
      ))}

      {/* rear wing: main plane plus the active flap that opens in Straight Mode */}
      <rect x="-2.28" y="-0.5" width="0.16" height="1.0" rx="0.02" fill={url("body")} />
      <g style={{ transform: "translateX(calc(var(--aero, 0) * -0.05px))" }}>
        <rect x="-2.44" y="-0.5" width="0.13" height="1.0" rx="0.02" fill="oklch(0.78 0.004 270)" />
        <rect x="-2.44" y="-0.5" width="0.13" height="1.0" rx="0.02" fill="var(--throttle)" style={{ opacity: "calc(var(--aero, 0) * 0.85)" }} />
      </g>
      {[-1, 1].map((s) => (
        <path key={s} d={`M-2.08 ${s * 0.5} L-2.52 ${s * 0.5} L-2.52 ${s * 0.55} L-2.08 ${s * 0.55} Z`} fill={url("accent")} />
      ))}
      <rect x="-2.53" y="-0.05" width="0.05" height="0.1" rx="0.01" fill={ACCENT} />
    </g>
  );
}

/** A tyre seen from above: shaded like a cylinder, with the compound colour on the sidewalls. */
function Tyre({ width, diameter, fill }: { width: number; diameter: number; fill: string }) {
  const x = -diameter / 2;
  const y = -width / 2;
  return (
    <g>
      <rect x={x} y={y} width={diameter} height={width} rx="0.08" fill={fill} />
      <rect x={x + 0.12} y={y + 0.012} width={diameter - 0.24} height="0.022" rx="0.01" fill="var(--coast)" opacity="0.85" />
      <rect x={x + 0.12} y={-y - 0.034} width={diameter - 0.24} height="0.022" rx="0.01" fill="var(--coast)" opacity="0.85" />
    </g>
  );
}

/** Both halves of one front-wing flap element, either side of the nose. */
function FlapPair({ x, chord, span: [inner, outer] }: { x: number; chord: number; span: [number, number] }) {
  return (
    <>
      {[-1, 1].map((s) => {
        const y = s < 0 ? -outer : inner;
        return (
          <g key={s}>
            <rect x={x} y={y} width={chord} height={outer - inner} rx="0.015" fill="oklch(0.78 0.004 270)" />
            <rect x={x} y={y} width={chord} height={outer - inner} rx="0.015" fill="var(--throttle)" style={{ opacity: "calc(var(--aero, 0) * 0.85)" }} />
          </g>
        );
      })}
    </>
  );
}

// Half the outline, nose to tail, mirrored below for the ghost silhouette.
const HALF_OUTLINE: [number, number][] = [
  [2.47, 0.9],
  [2.0, 0.9],
  [2.0, 0.3],
  [1.9, 0.3],
  [1.9, 0.95],
  [1.2, 0.95],
  [1.2, 0.4],
  [1.08, 0.36],
  [0.78, 0.7],
  [-1.36, 0.7],
  [-1.49, 0.6],
  [-1.49, 0.95],
  [-2.21, 0.95],
  [-2.21, 0.55],
  [-2.53, 0.55],
];
const GHOST_PATH =
  "M" +
  [...HALF_OUTLINE, ...HALF_OUTLINE.map(([x, y]) => [x, -y] as const).reverse()].map(([x, y]) => `${x} ${y}`).join(" L") +
  " Z";

/** A flat silhouette of the car, for ghost trails. */
export function CarGhost() {
  return <path d={GHOST_PATH} />;
}
