import { calendar, type Round } from "./calendar";
import labels from "./track-labels.json";

/*
  Each round on the calendar with what the track renders add: where each corner
  number and the start line sit in the picture, each sector's length and how far
  the track climbs. track-labels.json is written by blender/render_track.py.
*/

type Point = { x: number; y: number };

export type TrackRender = {
  corners: (Point & { n: number })[];
  start: Point;
  /** Sector 1, 2 and 3, in metres. */
  sectorM: [number, number, number];
  /** Highest point less lowest, in metres; 0 where the track is drawn level. */
  climbM: number;
};

export type Track = Round & { render: TrackRender };

export const tracks: Track[] = calendar.map((r) => {
  const render = (labels as unknown as Record<string, TrackRender>)[r.slug];
  if (!render) throw new Error(`No render for ${r.slug}: run blender/render_track.py`);
  return { ...r, render };
});

/** Heights come from terrain models good to a few metres, so climbs are shown to the nearest 5 m. */
export const roundClimb = (m: number) => Math.max(5, Math.round(m / 5) * 5);

/** Drawn level when the real track is within a few metres of flat (see blender/tracks/config.json). */
export const isLevel = (t: Track) => t.render.climbM === 0;
