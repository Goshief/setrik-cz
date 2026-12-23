import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/siteUrl";

// Canonical destination routes only; legacy redirect aliases are excluded.
const PUBLIC_ROUTES = [
  "/",
  "/akce",
  "/letaky",
  "/muj-nakupni-seznam",
  "/plan-nakupu",
  "/zrnka",
  "/podminky",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return PUBLIC_ROUTES.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: path === "/" || path === "/akce" || path === "/letaky" ? "daily" : "weekly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
