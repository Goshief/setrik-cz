import type { MetadataRoute } from "next";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";
import { isPublicSeoIndexPage } from "@/lib/publicSeoPageIndex";
import { loadPublicSeoSnapshot } from "@/lib/publicSeoSnapshot";

export const dynamic = "force-dynamic";

const PUBLIC_ROUTES = ["/", "/akce", "/letaky", "/slevy", "/obchody", "/nabidky"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const pages = isIndexableProductionSite() ? await loadPublicSeoSnapshot() : [];
  const paths = [...PUBLIC_ROUTES, ...pages.filter(p => isPublicSeoIndexPage(p, pages)).map(p => p.path)];
  return paths.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: "daily",
    priority: 1,
  }));
}
