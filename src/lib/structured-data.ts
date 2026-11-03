import type { Chapter } from "./chapters";
import { glossary, type TermSlug } from "./glossary";
import { SITE_NAME, SITE_URL } from "./site";

const site = { "@type": "WebSite", name: SITE_NAME, url: SITE_URL };

export function chapterJsonLd(chapter: Chapter) {
  const url = `${SITE_URL}/${chapter.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: chapter.title,
    description: chapter.blurb,
    url,
    image: `${url}/opengraph-image`,
    inLanguage: "en",
    about: { "@type": "Thing", name: "Formula One" },
    isPartOf: site,
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  };
}

export function termJsonLd(slug: TermSlug) {
  const entry = glossary[slug];
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: entry.term,
    description: entry.definition,
    url: `${SITE_URL}/glossary/${slug}`,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: `${SITE_NAME} F1 glossary`,
      url: `${SITE_URL}/glossary`,
    },
  };
}
