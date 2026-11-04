// Renders the site's icons from the two SVGs. Run from the repo root after changing either:
//   node scripts/icons/make.mjs
// Needs rsvg-convert (brew install librsvg).
//
//   src/app/icon.svg          -> src/app/favicon.ico (16, 32, 48), for browsers that skip SVG icons
//   scripts/icons/icon-large  -> src/app/apple-icon.png (180), public/icon-192.png, public/icon-512.png

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const render = (svg, size) => execFileSync("rsvg-convert", ["-w", String(size), "-h", String(size), svg]);

const SMALL = "src/app/icon.svg";
const LARGE = "scripts/icons/icon-large.svg";

writeFileSync("src/app/apple-icon.png", render(LARGE, 180));
writeFileSync("public/icon-192.png", render(LARGE, 192));
writeFileSync("public/icon-512.png", render(LARGE, 512));

// An .ico is a directory of images; each entry here holds a PNG, which every current browser reads.
const pngs = [16, 32, 48].map((size) => ({ size, data: render(SMALL, size) }));
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(pngs.length, 4);
let offset = 6 + 16 * pngs.length;
const entries = pngs.map(({ size, data }) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(size, 0); // width
  e.writeUInt8(size, 1); // height
  e.writeUInt16LE(1, 4); // colour planes
  e.writeUInt16LE(32, 6); // bits per pixel
  e.writeUInt32LE(data.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += data.length;
  return e;
});
writeFileSync("src/app/favicon.ico", Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]));

console.log("icons written");
