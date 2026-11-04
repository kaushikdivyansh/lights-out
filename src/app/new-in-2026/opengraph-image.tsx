import { NEW_RULES } from "@/lib/chapters";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";
import { season } from "@/lib/season";

export const alt = `${NEW_RULES.title}: the ${season.year} Formula 1 rule changes`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({
    eyebrow: "For returning fans",
    title: NEW_RULES.title,
    subtitle: "Moving wings, Overtake Mode, half-electric engines and an eleventh team.",
  });
}
