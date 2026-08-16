import type { MetadataRoute } from "next";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  const indexable = isIndexableProductionSite();

  return {
    rules: indexable
      ? { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] }
      : { userAgent: "*", disallow: "/" },
    sitemap: `${origin}/sitemap.xml`,
    host: indexable ? origin : undefined,
  };
}
