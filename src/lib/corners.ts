import type { Segment } from "./track/sim";

export type CornerType = {
  id: string;
  name: string;
  tagline: string;
  body: string;
  examples: string[];
  segments: Segment[];
  entryKmh: number;
};

export const anatomyCorner: { segments: Segment[]; entryKmh: number } = {
  segments: [["straight", 130], ["right", 22, 90], ["straight", 80]],
  entryKmh: 300,
};

export const cornerTypes: CornerType[] = [
  {
    id: "hairpin",
    name: "Hairpin",
    tagline: "A U-turn at the end of a straight",
    body: "The slowest corners in F1. Drivers brake from over {{300}} to a crawl, swing the car round, then fight for grip as they get back on the power. That long braking zone is where most overtakes happen: the chasing car brakes a few metres later and dives down the inside.",
    examples: ["Fairmont Hairpin, Monaco: the slowest corner of the season", "Turn 10, Montreal"],
    segments: [["straight", 160], ["left", 15, 180], ["straight", 90]],
    entryKmh: 310,
  },
  {
    id: "ninety",
    name: "90-degree corner",
    tagline: "The building block of street circuits",
    body: "Street tracks follow city blocks, so they are full of right angles. There is no trick to it: brake in a straight line, [[turn-in|turn in]], clip the [[apex]], and get on the throttle as early as the car allows.",
    examples: ["Baku City Circuit", "Marina Bay, Singapore"],
    segments: [["straight", 120], ["right", 22, 90], ["straight", 70]],
    entryKmh: 300,
  },
  {
    id: "chicane",
    name: "Chicane",
    tagline: "A quick left-right squiggle",
    body: "Chicanes are often added to slow cars down before a dangerous section. The fastest way through is to drive it as straight as possible, which is why you see cars bounce over the [[kerb|kerbs]]: every bit of kerb they use is steering they don’t have to do.",
    examples: ["Variante del Rettifilo, Monza", "Final chicane, Montreal (the Wall of Champions)"],
    segments: [["straight", 120], ["right", 15, 60], ["straight", 4], ["left", 15, 60], ["straight", 70]],
    entryKmh: 330,
  },
  {
    id: "esses",
    name: "Esses",
    tagline: "Linked bends that flick left, right, left",
    body: "Each corner sets up the next, so the driver has to compromise: a slightly slower first bend can mean a much faster exit from the last. One small mistake ruins the whole sequence. Engineers use esses to judge how balanced a car is.",
    examples: ["S Curves, Suzuka", "Maggotts and Becketts, Silverstone"],
    segments: [
      ["straight", 50],
      ["left", 95, 45],
      ["right", 95, 70],
      ["left", 95, 70],
      ["right", 95, 45],
      ["straight", 50],
    ],
    entryKmh: 290,
  },
  {
    id: "sweeper",
    name: "High-speed sweeper",
    tagline: "A long, fast curve held on downforce",
    body: "F1 cars generate so much [[downforce]] that the faster they go, the harder they’re pressed into the track. In a sweeper drivers barely brake. The question is how much speed they dare to carry, and they feel [[g-force|4 to 5 g]] pulling them sideways.",
    examples: ["Copse, Silverstone", "130R, Suzuka"],
    segments: [["straight", 90], ["right", 150, 85], ["straight", 90]],
    entryKmh: 320,
  },
  {
    id: "double-apex",
    name: "Double apex",
    tagline: "Two corners welded together",
    body: "A long corner the driver attacks as two: they touch the inside [[kerb]] once, let the car drift out slightly, then come back to a second apex. Getting the second one right matters most, because it sets the exit speed.",
    examples: ["Turn 8, Istanbul Park (it has four apexes)", "Luffield, Silverstone"],
    segments: [["straight", 100], ["right", 24, 80], ["straight", 30], ["right", 24, 80], ["straight", 70]],
    entryKmh: 290,
  },
  {
    id: "kink",
    name: "Kink",
    tagline: "A bend taken flat out",
    body: "Barely a corner at all. On the [[racing-line|racing line]] the car hardly turns, so drivers keep their foot down. Kinks still count: they matter in the rain, on cold tyres, and when a damaged car loses [[downforce]].",
    examples: ["The seafront run at Baku", "The fast bends of Jeddah"],
    segments: [["straight", 140], ["left", 250, 18], ["straight", 140]],
    entryKmh: 320,
  },
];
