import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/siteUrl";

const PUBLIC_ROUTES = [
  "/",
  "/hledani",
  "/akce",
  "/prehled",
  "/mapa",
  "/plan-nakupu",
  "/zrnka",
  "/podminky",
  "/soukromi",
  "/cookies",
  "/o-nas",
  "/kontakt",
  "/faq",
  "/nahlasit",
  "/kariera",
  "/pro-media",
  "/mapa-stranek",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return PUBLIC_ROUTES.map((path) => ({
    url: new URL(path, `${origin}/`).toString(),
    changeFrequency: path === "/" || path === "/akce" ? "daily" : "weekly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
