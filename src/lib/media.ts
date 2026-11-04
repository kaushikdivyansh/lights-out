/*
  When a pinned graphic sits beside its text instead of on top of it: from a laptop's width up, and on a phone
  turned sideways, where stacking the graphic over the text would leave the text a sliver of the height. The
  `split:` variant in globals.css is the same condition; keep the two in step.
*/
const WIDE = "(min-width: 64rem)";
const SIDEWAYS_PHONE = "(orientation: landscape) and (max-height: 32rem) and (min-width: 40rem)";

/** For matchMedia. */
export const SPLIT_MEDIA = `${WIDE}, ${SIDEWAYS_PHONE}`;

/** For an image in the graphic's column (`sizes` takes one condition per entry, so the two go separately). */
export const SPLIT_SIZES = `${WIDE} 60vw, ${SIDEWAYS_PHONE} 50vw, 100vw`;
