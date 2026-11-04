import { season } from "./season";

/*
  The scroll story for the exploded car. The pictures are rendered in Blender
  (blender/render_frames.py) from the same ten steps, in the same order: each step
  is one pose of the car, with FRAMES_PER_STEP frames carrying it to the next.
  Body copy uses RichText markers ([[term]] for glossary terms).
*/

export type CarStep = {
  id: string;
  title: string;
  body: string;
  /** Show the Corner/Straight Mode switch, which plays this step's wing clip. */
  aeroToggle?: boolean;
};

/** Frames between one step's pose and the next (render_frames.py FRAMES_PER_STEP). */
export const FRAMES_PER_STEP = 30;
/** Frames in each wing clip, from Corner Mode to Straight Mode (CLIP_FRAMES). */
export const CLIP_FRAMES = 8;
/** Part of every frame's URL. Browsers keep the frames for a year (next.config.ts), so bump this after a re-render. */
export const FRAMES_VERSION = 1;

const { car } = season;

export const carSteps: CarStep[] = [
  {
    id: "intro",
    title: `This is a ${season.year} Formula 1 car`,
    body: `${(car.wheelbaseMm / 1000).toFixed(1)} metres between the wheels, ${(car.widthMm / 1000).toFixed(1)} metres wide, and at least ${car.minWeightKg} kg with the driver on board. Smaller and lighter than the cars before it. Scroll, and we’ll take it apart.`,
  },
  {
    id: "apart",
    title: "Taken apart",
    body: "A modern F1 car is made of thousands of parts, but nine big pieces do most of the work. Each one is a trade-off between speed, grip, cooling and weight.",
  },
  {
    id: "front-wing",
    title: "Front wing",
    body: "The first thing to hit the air. It presses the front tyres into the track with [[downforce]], and steers the airflow around the front wheels and along the car. And new for 2026, its flaps move. Switch to [[straight-mode|Straight Mode]] and watch them flatten.",
    aeroToggle: true,
  },
  {
    id: "cell",
    title: "Survival cell and halo",
    body: "The driver sits in a carbon-fibre tub that has to pass the FIA’s crash tests before the car can race. Above their head is the halo, a titanium hoop added in 2018 that can take the weight of a double-decker bus.",
  },
  {
    id: "power-unit",
    title: "Power unit",
    body: "A 1.6-litre V6 turbo engine, an electric motor and a battery. From 2026 the electric side makes about half of the car’s power, harvested under braking with [[recharge|Recharge]], and the engine runs on sustainable fuel. F1 calls the whole package the [[power-unit|power unit]].",
  },
  {
    id: "sidepods",
    title: "Sidepods",
    body: "Radiators inside cool the engine, the battery and the electronics. Their outside shape steers air towards the back of the car, which is why every team’s sidepods look different.",
  },
  {
    id: "floor",
    title: "Floor and diffuser",
    body: "The underside of the car makes a big share of its [[downforce]]. Air rushing beneath it sucks the car towards the track, and the diffuser at the back lets it out. For 2026 the floor is narrower and flatter, so cars rely a little less on it.",
  },
  {
    id: "rear-wing",
    title: "Rear wing",
    body: "[[downforce|Downforce]] at the back, and the other half of active aero. In [[straight-mode|Straight Mode]] the top flap lies flat, opening a gap that sheds [[drag]] on the straights. The moment the driver brakes it snaps back to [[corner-mode|Corner Mode]]. Try it.",
    aeroToggle: true,
  },
  {
    id: "wheels",
    title: "Wheels, tyres and brakes",
    body: "18-inch wheels wear Pirelli’s narrower 2026 tyres, with the [[compound]] colour on the sidewall. Behind each one sits a carbon brake disc that glows at over 1,000°C under heavy braking.",
  },
  {
    id: "together",
    title: "Back together",
    body: "Change one part and you change the others: a bigger wing makes more grip but more drag, a slimmer sidepod cools less. Every team works to the same rulebook and ends up with a different car.",
  },
];
