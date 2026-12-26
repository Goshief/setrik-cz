import type { MetadataRoute } from "next";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  const indexable = isIndexableProductionSite();

  return {
    rules: indexable
      ? { userAgent: "*", allow: ["/$", "/akce$", "/letaky$", "/letaky/", "/slevy$", "/slevy/", "/obchody$", "/obchody/", "/produkt/", "/nabidky$", "/nabidky/verejne/", "/nabidky/produkty/", "/nabidky/skupiny/", "/nabidky/*-*$", "/robots.txt$", "/sitemap.xml$", "/_next/static/"], disallow: "/" }
      : { userAgent: "*", disallow: "/" },
    sitemap: `${origin}/sitemap.xml`,
    host: indexable ? origin : undefined,
  };
}
