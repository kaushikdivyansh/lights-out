import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_URL } from "./site";

/*
  Shared social-share card. Each route's opengraph-image.tsx calls this with
  its own eyebrow and title. Satori only supports flexbox and inline SVG, so
  the layout is all flex and the racing-line graphic is a hand-drawn path.
*/

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const BG = "#111114";
const INK = "#f4f4f6";
const INK_3 = "#8a8a94";
const RED = "#e5383b";
const AMBER = "#f2c14e";
const GREEN = "#5fd38d";
const CARBON = "#1d1d22";
const CARBON_EDGE = "#34343c";

/*
  The subtitle gets three lines at most: past about 150 characters (a long glossary definition) it pushed the title
  up into the wordmark. Keep the first sentence if that alone fits and says enough, otherwise cut at a word.
*/
const SUBTITLE_MAX = 150;
function fit(text: string) {
  if (text.length <= SUBTITLE_MAX) return text;
  const sentence = text.match(/^.+?[.!?](?=\s|$)/)?.[0];
  if (sentence && sentence.length >= 40 && sentence.length <= SUBTITLE_MAX) return sentence;
  return text.slice(0, text.lastIndexOf(" ", SUBTITLE_MAX - 1)).replace(/[,;:]$/, "") + "…";
}

export function ogImage({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: BG, color: INK, position: "relative" }}>
        {/* a corner with the racing line coloured by braking, cornering and throttle */}
        <svg width="560" height="630" viewBox="0 0 560 630" style={{ position: "absolute", right: 0, top: 0 }}>
          <path d="M40 -20 L330 260 Q420 350 420 470 L420 660" stroke="#26262b" strokeWidth="120" fill="none" />
          <path d="M40 -20 L330 260 Q420 350 420 470 L420 660" stroke="#3a3a42" strokeWidth="4" fill="none" strokeDasharray="0" />
          <path d="M80 -40 L300 190" stroke={GREEN} strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M300 190 Q350 240 370 300" stroke={RED} strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M370 300 Q385 345 382 390" stroke={AMBER} strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M382 390 Q378 470 440 650" stroke={GREEN} strokeWidth="10" fill="none" strokeLinecap="round" />
        </svg>

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", width: 760 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* the gantry, as in the header: five units of two lamps, all lit */}
            <div style={{ display: "flex", gap: 4 }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  style={{ display: "flex", flexDirection: "column", gap: 4, padding: 4, borderRadius: 6, background: CARBON, border: `1.5px solid ${CARBON_EDGE}` }}
                >
                  {[0, 1].map((j) => (
                    <div key={j} style={{ width: 12, height: 12, borderRadius: 6, background: RED, boxShadow: `0 0 8px ${RED}` }} />
                  ))}
                </div>
              ))}
            </div>
            <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.5 }}>{SITE_NAME}</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: 24, color: INK_3, letterSpacing: 3, textTransform: "uppercase" }}>{eyebrow}</div>
            <div style={{ fontSize: title.length > 24 ? 68 : 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>{title}</div>
            {subtitle && <div style={{ fontSize: 30, color: INK_3, lineHeight: 1.35 }}>{fit(subtitle)}</div>}
          </div>

          {/* the address, so a shared card says where it leads (the tagline repeated the home card's title) */}
          <div style={{ fontSize: 22, color: INK_3 }}>{new URL(SITE_URL).host}</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
