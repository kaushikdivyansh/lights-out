import { getChapter } from "@/lib/chapters";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

const chapter = getChapter("driving-styles")!;

export const alt = `Chapter ${chapter.number}: ${chapter.title}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({ eyebrow: `Chapter ${chapter.number}`, title: chapter.title, subtitle: chapter.blurb });
}
