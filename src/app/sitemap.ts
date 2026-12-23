import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/siteUrl";

// Persistent SEO pages remain excluded until content and access checks pass.

export const dynamic = "force-dynamic";

const PUBLIC_ROUTES = ["/nabidky"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  return PUBLIC_ROUTES.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: "daily",
    priority: 1,
  }));
}
