import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/siteUrl";

const PUBLIC_ROUTES = [
  "/",
  "/hledani",
  "/akce",
  "/letaky",
  "/prehled",
  "/mapa",
  "/plan-nakupu",
  "/zrnka",
  "/podminky",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return PUBLIC_ROUTES.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: path === "/" || path === "/akce" || path === "/letaky" ? "daily" : "weekly",
    priority: path === "/" ? 1 : path === "/letaky" ? 0.85 : 0.7,
  }));
}
