import type { MetadataRoute } from "next";
import { isProductionTrafficStopped } from "@/lib/productionTrafficStop";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";

// Canonical destination routes only; legacy redirect aliases are excluded.
const PUBLIC_ROUTES = [
  "/",
  "/akce",
  "/letaky",
  "/podminky",
] as const;

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!isIndexableProductionSite() || process.env.SETRIK_ALLOW_INDEXING !== "true" || process.env.SETRIK_REQUIRE_VERIFIED_EMAIL === "true" || isProductionTrafficStopped()) return [];
  const origin = siteOrigin();
  return PUBLIC_ROUTES.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: path === "/" || path === "/akce" || path === "/letaky" ? "daily" : "weekly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
