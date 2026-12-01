/**
 * Single source of truth for site-wide facts.
 *
 * RULE: every claim in this file must be verifiable. Anything GJH has not
 * confirmed in writing belongs in content/TODO-CLIENT-INPUT.md, not here.
 */

import { sectorKeywords } from "./sectors";

export const site = {
  name: "GJH CONSULTING SERVICES INC",
  legalName: "GJH CONSULTING SERVICES INC",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://gjh-inc.com",
  email: "consult@gjh-inc.com", // canonical everywhere
  linkedin: "https://www.linkedin.com/company/gjhinc",
  founded: "2009",
  tagline: "Consulting for organizations putting AI to work.",
  description:
    "GJH CONSULTING SERVICES INC helps teams find where AI genuinely helps, build the systems that deliver it, and keep the data underneath in good order. Consulting since 2009.",
  address: {
    street: "28 Geary St, Suite 650 PMB 5481",
    city: "San Francisco",
    region: "CA",
    postal: "94108",
    country: "United States",
  },
} as const;

export const nav = [
  { href: "/work", label: "Work" },
  { href: "/sectors", label: "Industries" },
  { href: "/insights", label: "Insights" },
  { href: "/updates", label: "Updates" },
  { href: "/partners", label: "Partners" },
  { href: "/about", label: "About" },
] as const;

/** Proof numbers. Each needs a source before it ships. */
export const proof = [
  { value: "2009", label: "Consulting since", note: "verified — stated on gjh-inc.com" },
  { value: "9", label: "Technology partnerships", note: "verified — Anthropic, OpenAI, Google, AWS, Databricks, Snowflake, Zoom, Omnissa, Microsoft" },
  { value: "TBD", label: "Engagements delivered", note: "NEEDS GJH INPUT" },
  { value: "TBD", label: "Median time to first working system", note: "NEEDS GJH INPUT" },
] as const;

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${site.url}/#organization`,
    name: site.legalName,
    alternateName: site.name,
    url: site.url,
    email: site.email,
    foundingDate: site.founded,
    description: site.description,
    sameAs: [site.linkedin],
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      postalCode: site.address.postal,
      addressCountry: site.address.country,
    },
    knowsAbout: [
      "Artificial intelligence consulting",
      "Data engineering",
      "Data warehousing",
      "Retrieval augmented generation",
      "Workflow automation",
      "Analytics engineering",
      ...sectorKeywords,
    ],
    areaServed: "US",
  };
}
