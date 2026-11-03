/*
  Team colours come as the teams publish them, in hex, tuned for TV graphics.
  On our pages some don't hold up: on white, Mercedes teal and Haas grey are
  barely visible (1.4:1 and 2:1), and on the dark theme the darkest blues sink
  into the background while the brightest colours glare. So each colour gets a
  twin per theme, keeping its hue:
  - light: the hex as published, unless it is under 3:1 against the page, the
    least a bar or swatch needs to be seen (WCAG 1.4.11); then it is darkened
    just enough to get there.
  - dark: a little less saturated, with lightness kept in a band that reads on
    the dark surface.
  The conversions are OKLab (Björn Ottosson), the space the site's tokens use.
*/

type Oklch = [number, number, number];

const LIGHT_BG: Oklch = [0.985, 0.002, 270]; // --bg in light mode, a touch darker than the cards
const MIN_CONTRAST = 3;
const DARK_L = [0.62, 0.82] as const; // the lightness band for dark mode
const DARK_C = 0.85; // and how much of the chroma is kept

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** sRGB hex to [lightness, chroma, hue in degrees] in OKLCH. */
export function hexToOklch(hex: string): Oklch {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return [L, Math.hypot(A, B), h < 0 ? h + 360 : h];
}

/** WCAG relative luminance of an OKLCH colour (clipped to sRGB). */
function luminance([L, C, H]: Oklch) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (v: number) => Math.min(1, Math.max(0, v));
  const r = clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const bl = clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

const contrast = (a: Oklch, b: Oklch) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const css = ([l, c, h]: Oklch) => `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;

/** A team colour for CSS: a light-dark() pair of its twins (see above). */
export function teamColor(hex: string) {
  const [l, c, h] = hexToOklch(hex);
  let light = hex;
  if (contrast([l, c, h], LIGHT_BG) < MIN_CONTRAST) {
    let dl = l;
    while (dl > 0 && contrast([dl, c, h], LIGHT_BG) < MIN_CONTRAST) dl -= 0.005;
    light = css([dl, c, h]);
  }
  const dark = css([Math.min(DARK_L[1], Math.max(DARK_L[0], l)), c * DARK_C, h]);
  return `light-dark(${light}, ${dark})`;
}
