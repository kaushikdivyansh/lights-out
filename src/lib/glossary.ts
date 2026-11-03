import { season } from "./season";

/*
  Every piece of jargon the site uses, defined once. Chapter copy marks terms
  inline (see RichText) and the definitions show on hover or tap; the glossary
  pages list the same entries.

  Keep each definition to one or two plain sentences a complete beginner can
  follow without knowing any other term.
*/

export type GlossaryGroup = "corners" | "car" | "rules" | "weekend" | "teams";

export const GLOSSARY_GROUPS: { key: GlossaryGroup; title: string }[] = [
  { key: "corners", title: "Corners and the track" },
  { key: "car", title: "The car and physics" },
  { key: "rules", title: "New for 2026" },
  { key: "weekend", title: "Tyres and race weekends" },
  { key: "teams", title: "Teams and the championship" },
];

export type GlossaryEntry = {
  term: string;
  group: GlossaryGroup;
  definition: string;
  /** Where it is explained properly: a chapter's slug, or new-in-2026 for the rule changes page. */
  chapter?: string;
};

const dry = season.tyres.dry;

export const glossary = {
  // Corners
  "racing-line": {
    term: "Racing line",
    group: "corners",
    definition: "The fastest path through a corner: start on the outside, cut to the inside, finish on the outside. It makes the bend as gentle as possible.",
    chapter: "corners",
  },
  "braking-point": {
    term: "Braking point",
    group: "corners",
    definition: "The spot where a driver hits the brakes for a corner. Braking a few metres later than a rival is how many overtakes happen.",
    chapter: "corners",
  },
  "turn-in": {
    term: "Turn-in",
    group: "corners",
    definition: "The moment the driver starts steering into a corner.",
    chapter: "corners",
  },
  apex: {
    term: "Apex",
    group: "corners",
    definition: "The point where the car comes closest to the inside of a corner, usually riding the kerb. It’s normally where the car is slowest.",
    chapter: "corners",
  },
  "track-out": {
    term: "Track-out",
    group: "corners",
    definition: "The point on a corner’s exit where the car runs back out to the edge of the track.",
    chapter: "corners",
  },
  hairpin: {
    term: "Hairpin",
    group: "corners",
    definition: "A corner that turns almost all the way back on itself, like a U-turn. The slowest corners in F1.",
    chapter: "corners",
  },
  chicane: {
    term: "Chicane",
    group: "corners",
    definition: "A quick left-right (or right-left) squiggle, often added to slow cars down before a dangerous section.",
    chapter: "corners",
  },
  esses: {
    term: "Esses",
    group: "corners",
    definition: "A series of linked bends that flick one way then the other, like the letter S.",
    chapter: "corners",
  },
  sweeper: {
    term: "Sweeper",
    group: "corners",
    definition: "A long corner taken at high speed with little or no braking, where downforce holds the car on the road.",
    chapter: "corners",
  },
  kink: {
    term: "Kink",
    group: "corners",
    definition: "A slight bend so gentle that drivers take it flat out.",
    chapter: "corners",
  },
  "double-apex": {
    term: "Double apex",
    group: "corners",
    definition: "A long corner driven as two, touching the inside kerb twice.",
    chapter: "corners",
  },
  banking: {
    term: "Banking",
    group: "corners",
    definition: "A corner whose road tilts inwards, like a velodrome, so the car can go round faster.",
    chapter: "corners",
  },
  kerb: {
    term: "Kerb",
    group: "corners",
    definition: "The raised red-and-white strip along the edge of the track in corners. Drivers ride over it to straighten their line.",
    chapter: "corners",
  },
  "gravel-trap": {
    term: "Gravel trap",
    group: "corners",
    definition: "A bed of loose gravel beyond the edge of a corner that slows down a car that runs off the track.",
    chapter: "corners",
  },

  // Car and physics
  downforce: {
    term: "Downforce",
    group: "car",
    definition: "Air pushing the car down onto the track, made by the wings and floor. More downforce means more grip, and it grows quickly with speed.",
    chapter: "the-car",
  },
  drag: {
    term: "Drag",
    group: "car",
    definition: "Air resistance pushing back against the car and slowing it down. The same wings that make downforce also make drag.",
    chapter: "the-car",
  },
  "g-force": {
    term: "g-force",
    group: "car",
    definition: "How hard the driver is pushed, measured against gravity. 5 g sideways means a force five times their own weight.",
    chapter: "drivers",
  },
  traction: {
    term: "Traction",
    group: "car",
    definition: "The grip the rear tyres have to put the engine’s power down without spinning.",
    chapter: "handling",
  },
  understeer: {
    term: "Understeer",
    group: "car",
    definition: "When the front tyres lose grip first, so the car won’t turn as much as the driver asks and runs wide.",
    chapter: "handling",
  },
  oversteer: {
    term: "Oversteer",
    group: "car",
    definition: "When the rear tyres lose grip first, so the back of the car slides out and the car turns more than the driver asked.",
    chapter: "handling",
  },
  balance: {
    term: "Balance",
    group: "car",
    definition: "How evenly grip is shared between the front and rear tyres. A balanced car slides at both ends at once; an unbalanced one understeers or oversteers.",
    chapter: "handling",
  },
  "counter-steer": {
    term: "Counter-steer",
    group: "car",
    definition: "Steering the opposite way to the corner to catch a car whose rear is sliding out. Also called opposite lock.",
    chapter: "handling",
  },
  "trail-braking": {
    term: "Trail braking",
    group: "car",
    definition: "Easing off the brake while turning into a corner, rather than finishing all the braking in a straight line. It keeps weight on the front tyres so the car turns in.",
    chapter: "driving-styles",
  },
  "pointy-front": {
    term: "Pointy front end",
    group: "car",
    definition: "A car that turns in quickly with only a little steering. It feels sharp, but the back of the car can snap away.",
    chapter: "driving-styles",
  },
  setup: {
    term: "Setup",
    group: "car",
    definition: "How a team adjusts the car for a track and a driver: wing angles, suspension stiffness, ride height and more. Small changes alter how the car feels.",
    chapter: "driving-styles",
  },
  "grip-circle": {
    term: "Grip circle",
    group: "car",
    definition: "A way to picture a tyre’s grip as a circle. The tyre can use its grip to brake, turn or accelerate, but the total can’t go outside the circle. Ask it to turn hard while also braking or accelerating hard, and it slides.",
    chapter: "handling",
  },
  "lock-up": {
    term: "Lock-up",
    group: "car",
    definition: "When a tyre stops turning under braking and skids, with a puff of smoke. It wears a flat spot into the tyre that causes vibration for the rest of the stint.",
    chapter: "handling",
  },
  telemetry: {
    term: "Telemetry",
    group: "car",
    definition: "Live data sent from the car to the team: speed, throttle, brakes, tyre temperatures and hundreds more readings.",
    chapter: "corners",
  },

  // 2026 rules
  "corner-mode": {
    term: "Corner Mode",
    group: "rules",
    definition: "The normal setting for the 2026 cars’ moving wings, angled steeply for maximum downforce and grip.",
    chapter: "the-car",
  },
  "straight-mode": {
    term: "Straight Mode",
    group: "rules",
    definition: "A setting, new for 2026, that flattens the front and rear wings to cut drag on set stretches of straight. Every driver can use it, and the wings snap back to Corner Mode as soon as the driver brakes or lifts off the throttle.",
    chapter: "the-car",
  },
  "overtake-mode": {
    term: "Overtake Mode",
    group: "rules",
    definition: "The main overtaking aid from 2026, now that DRS is gone. A driver within one second of the car ahead at a detection point gets extra electrical energy to use on the next lap.",
    chapter: "new-in-2026",
  },
  boost: {
    term: "Boost",
    group: "rules",
    definition: "A button that lets a driver spend stored battery energy for extra power, anywhere on the lap, for attacking or defending.",
    chapter: "new-in-2026",
  },
  recharge: {
    term: "Recharge",
    group: "rules",
    definition: "Refilling the battery by harvesting energy when the car brakes or the driver lifts off the throttle.",
    chapter: "the-car",
  },
  "lift-and-coast": {
    term: "Lift and coast",
    group: "rules",
    definition: "Lifting off the throttle a little before the braking zone and coasting, so the car can recharge its battery (or save fuel and brakes). It costs a little time on that straight.",
    chapter: "driving-styles",
  },
  "super-clipping": {
    term: "Super clipping",
    group: "rules",
    definition: "The car recharging its battery near the end of some straights even with the throttle flat, so it slows down before the driver brakes. It’s new for 2026.",
    chapter: "driving-styles",
  },
  drs: {
    term: "DRS",
    group: "rules",
    definition: "Drag Reduction System: a flap in the rear wing a chasing driver could open on straights to help overtake. Used from 2011 to 2025, then replaced by active aero and Overtake Mode.",
    chapter: "new-in-2026",
  },
  "power-unit": {
    term: "Power unit",
    group: "rules",
    definition: `F1’s name for the engine: a 1.6-litre turbocharged V6 working with an electric motor. From ${season.year} the electric side supplies about half the power.`,
    chapter: "the-car",
  },

  // Tyres and race weekend
  compound: {
    term: "Compound",
    group: "weekend",
    definition: `A tyre’s rubber mix, graded by how soft it is. ${season.tyres.supplier} makes ${dry[0]} (hardest) to ${dry[dry.length - 1]} (softest) and brings three to each race, called hard, medium and soft. Softer is faster but wears out sooner.`,
    chapter: "tyres",
  },
  stint: {
    term: "Stint",
    group: "weekend",
    definition: "The laps a driver does on one set of tyres, from leaving the pits until the next stop.",
    chapter: "tyres",
  },
  degradation: {
    term: "Degradation",
    group: "weekend",
    definition: "How much slower a tyre gets as it wears. Teams call it “deg”. High deg means lap times fall away quickly.",
    chapter: "tyres",
  },
  cliff: {
    term: "The cliff",
    group: "weekend",
    definition: "The point where a worn tyre suddenly loses its grip and lap times drop off sharply.",
    chapter: "tyres",
  },
  graining: {
    term: "Graining",
    group: "weekend",
    definition: "Little rolls of rubber that tear off the tread and stick back on to it, so the tyre slides on them. It often clears after a few laps.",
    chapter: "tyres",
  },
  blistering: {
    term: "Blistering",
    group: "weekend",
    definition: "Bubbles that form when the inside of a tyre gets too hot. They leave chunks missing from the tread.",
    chapter: "tyres",
  },
  intermediate: {
    term: "Intermediate",
    group: "weekend",
    definition: "The green-marked tyre with shallow grooves, for a damp track or light rain. Full wets (blue) have deeper grooves for heavy rain.",
    chapter: "tyres",
  },
  crossover: {
    term: "Crossover",
    group: "weekend",
    definition: "The moment a drying (or wetting) track makes the next type of tyre faster, and everyone starts thinking about pitting.",
    chapter: "tyres",
  },
  "pit-stop": {
    term: "Pit stop",
    group: "weekend",
    definition: "When a car comes into the pit lane for fresh tyres. The crew changes all four in around two seconds.",
    chapter: "tyres",
  },
  undercut: {
    term: "Undercut",
    group: "weekend",
    definition: "Pitting before a rival, then using the speed of fresh tyres to be ahead once they’ve made their own stop.",
    chapter: "tyres",
  },
  overcut: {
    term: "Overcut",
    group: "weekend",
    definition: "Staying out longer than a rival who has pitted, hoping clear track and a good rhythm make up the time.",
    chapter: "tyres",
  },
  qualifying: {
    term: "Qualifying",
    group: "weekend",
    definition: "The Saturday session that sets the starting order. It runs in three knockout rounds, Q1, Q2 and Q3, with the slowest drivers dropping out after each of the first two.",
    chapter: "first-race",
  },
  "pole-position": {
    term: "Pole position",
    group: "weekend",
    definition: "First place on the starting grid, earned by setting the fastest lap in qualifying.",
    chapter: "first-race",
  },
  sprint: {
    term: "Sprint",
    group: "weekend",
    definition: `A short race of about ${season.points.sprintDistanceKm} km held on ${season.points.sprintWeekends} weekends a season, with points for the top ${season.points.sprint.length}.`,
    chapter: "first-race",
  },
  "safety-car": {
    term: "Safety car",
    group: "weekend",
    definition: "A road car that leads the field at reduced speed after a crash or hazard. No overtaking is allowed until it pulls in.",
    chapter: "first-race",
  },
  vsc: {
    term: "Virtual Safety Car",
    group: "weekend",
    definition: "A period of reduced speed with no actual safety car on track. Every driver must stick to a set slower pace, and nobody may overtake.",
    chapter: "first-race",
  },

  // Teams ("constructors" rather than "constructor", which every JS object already has)
  constructors: {
    term: "Constructor",
    group: "teams",
    definition: "F1’s word for a team, because every team must design and build its own car. The Constructors’ Championship adds up the points of each team’s two drivers.",
    chapter: "teams",
  },
  "team-principal": {
    term: "Team principal",
    group: "teams",
    definition: "The person in charge of a team. They run the factory and the race crew and make the big calls, such as strategy and which drivers to hire.",
    chapter: "teams",
  },
  "works-team": {
    term: "Works team",
    group: "teams",
    definition: "A team that builds its own engine, or is the official partner of the company that does. It gets the engine designed around its car.",
    chapter: "teams",
  },
  "customer-team": {
    term: "Customer team",
    group: "teams",
    definition: "A team that buys its engine from another maker. The engine is the same, but the car around it is the team’s own.",
    chapter: "teams",
  },
  teammate: {
    term: "Teammate",
    group: "teams",
    definition: "The other driver in the same team. With the same car, they’re the one rival a driver can be measured against fairly.",
    chapter: "teams",
  },
  sector: {
    term: "Sector",
    group: "weekend",
    definition: "One of the three parts every lap is split into for timing, so you can see where on the track a driver is quick or slow.",
    chapter: "tracks",
  },
  "street-circuit": {
    term: "Street circuit",
    group: "weekend",
    definition: "A track laid out on public roads that are closed for the race weekend, with walls close on both sides. Monaco is the most famous.",
    chapter: "tracks",
  },
  superlicence: {
    term: "Superlicence",
    group: "teams",
    definition: "The licence a driver needs to race in F1. It takes 40 points from junior series over three seasons, two full seasons of racing, a rules test and an 18th birthday.",
    chapter: "drivers",
  },
  "driver-academy": {
    term: "Driver academy",
    group: "teams",
    definition: "A team’s scheme for signing young drivers and paying towards their racing. The aim is to bring a future champion to F1.",
    chapter: "drivers",
  },
  rookie: {
    term: "Rookie",
    group: "teams",
    definition: "A driver in their first season of F1, with no grand prix starts before it.",
    chapter: "drivers",
  },
  "cost-cap": {
    term: "Cost cap",
    group: "teams",
    definition: `The most a team may spend in a season, $${season.costCapMillionUsd} million in ${season.year}. Drivers’ pay and a few other costs don’t count.`,
    chapter: "teams",
  },
} satisfies Record<string, GlossaryEntry>;

export type TermSlug = keyof typeof glossary;

/**
 * How a term reads mid-sentence: "Apex" becomes "apex", but names that are
 * capitalised throughout ("Corner Mode", "DRS") stay as they are.
 */
export function inlineName(slug: TermSlug) {
  const { term } = glossary[slug];
  return term.slice(1) === term.slice(1).toLowerCase() ? term.toLowerCase() : term;
}

export function isTermSlug(slug: string): slug is TermSlug {
  return Object.hasOwn(glossary, slug);
}
