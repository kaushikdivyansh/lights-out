import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "F1 glossary";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({ eyebrow: "Reference", title: "F1 glossary", subtitle: "Every term a beginner hears on TV, explained in a sentence or two." });
}
