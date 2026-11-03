import type { MetadataRoute } from "next";
import { chapters } from "@/lib/chapters";
import { glossary } from "@/lib/glossary";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, priority: 1 },
    ...chapters.filter((c) => c.ready).map((c) => ({ url: `${SITE_URL}/${c.slug}`, priority: 0.9 })),
    { url: `${SITE_URL}/glossary`, priority: 0.7 },
    ...Object.keys(glossary).map((slug) => ({ url: `${SITE_URL}/glossary/${slug}`, priority: 0.5 })),
  ];
}
