import type { Chapter } from "./chapters";
import { glossary, type TermSlug } from "./glossary";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

const site = { "@type": "WebSite", name: SITE_NAME, url: SITE_URL };

/** The home page: the site itself, and who publishes it, with the gantry as its logo. */
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        alternateName: `${SITE_NAME}: Formula 1, explained from zero`,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: "en",
        publisher: { "@id": `${SITE_URL}/#publisher` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#publisher`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: `${SITE_URL}/icon-512.png`,
      },
    ],
  };
}

/** A chapter, or a page written like one (What’s new in 2026). */
export function chapterJsonLd(chapter: Pick<Chapter, "slug" | "title" | "blurb">) {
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
