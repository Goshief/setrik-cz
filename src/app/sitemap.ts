import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/siteUrl";

const PUBLIC_ROUTES = ["/nabidky"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return PUBLIC_ROUTES.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: "daily",
    priority: 1,
  }));
}
