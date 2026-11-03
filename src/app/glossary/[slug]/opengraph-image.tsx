import { glossary, isTermSlug } from "@/lib/glossary";
import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "An F1 glossary term";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return Object.keys(glossary).map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = isTermSlug(slug) ? glossary[slug] : undefined;
  return ogImage({ eyebrow: "F1 glossary", title: entry?.term ?? "Glossary", subtitle: entry?.definition });
}
