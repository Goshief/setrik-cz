import type { MetadataRoute } from "next";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";
import { isProductionTrafficStopped } from "@/lib/productionTrafficStop";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const indexable =
    isIndexableProductionSite() &&
    process.env.SETRIK_ALLOW_INDEXING === "true" &&
    process.env.SETRIK_REQUIRE_VERIFIED_EMAIL !== "true" &&
    !isProductionTrafficStopped();

  if (!indexable) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/", "/auth/", "/prihlaseni", "/muj-ucet", "/muj-nakupni-seznam", "/plan-nakupu", "/zrnka"] },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
