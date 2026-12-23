import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/siteUrl";

import { loadPublicSeoSnapshot } from "@/lib/publicSeoSnapshot";

export const dynamic = "force-dynamic";

const PUBLIC_ROUTES = ["/nabidky"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const pages = await loadPublicSeoSnapshot();
  return [...PUBLIC_ROUTES, ...pages.map(page => page.path)].map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: "daily",
    priority: 1,
  }));
}
