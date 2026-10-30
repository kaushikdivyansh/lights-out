"use client";

import { inlineName, isTermSlug } from "@/lib/glossary";
import { Term } from "./Term";
import { convertSpeed, unitLabel, useSpeedUnit } from "./units";

const TOKEN = /\{\{(\d+)\}\}|\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

/**
 * Chapter copy with two kinds of marker:
 *
 *   {{300}}            a speed in km/h, shown in the viewer's unit
 *   [[apex]]           a glossary term, shown as the glossary's name
 *   [[kerb|kerbs]]     a glossary term with different display text
 *
 * In mph, speeds round down to a tidy ten: copy says things like "over 300 km/h".
 *
 * Pass `plain` inside other buttons or links: terms then render as text,
 * because interactive elements can't nest.
 */
export function RichText({ text, plain = false }: { text: string; plain?: boolean }) {
  const unit = useSpeedUnit();
  const out: React.ReactNode[] = [];
  let last = 0;

  for (const m of text.matchAll(TOKEN)) {
    out.push(text.slice(last, m.index));
    last = m.index + m[0].length;
    const [, speed, slug, label] = m;

    if (speed) {
      const kmh = Number(speed);
      const value = unit === "mph" ? Math.floor(convertSpeed(kmh, unit) / 10) * 10 : kmh;
      out.push(
        <span key={m.index} className="whitespace-nowrap">
          {value} {unitLabel(unit)}
        </span>,
      );
    } else if (isTermSlug(slug)) {
      const shown = label ?? inlineName(slug);
      out.push(
        plain ? (
          shown
        ) : (
          <Term key={m.index} slug={slug}>
            {shown}
          </Term>
        ),
      );
    } else {
      // A typo in a term marker should fail the build, not ship as broken text.
      throw new Error(`Unknown glossary term "${slug}" in: ${text}`);
    }
  }
  out.push(text.slice(last));

  return <>{out}</>;
}
