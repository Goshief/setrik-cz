import { decodeHtmlEntities } from "./validity";

export function absUrl(href: string, base: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

export function decodeRepeated(value: string): string {
  let current = value.replace(/\+/g, " ");
  for (let i = 0; i < 4; i += 1) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next;
    } catch {
      break;
    }
  }
  return current;
}

export function filenameFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const pathName = parsed.pathname.split("/").filter(Boolean).pop() ?? "";
    const queryName = parsed.searchParams.get("filename") ?? pathName;
    const name = decodeRepeated(queryName || pathName);
    return name || null;
  } catch {
    const name = decodeRepeated(
      url.split("?")[0]?.split("#")[0]?.split("/").pop() ?? "",
    );
    return name || null;
  }
}

export function sanitizeInternalKey(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return cleaned.slice(0, 180) || "leaflet";
}

export function extractPdfUrls(html: string): string[] {
  const found = new Set<string>();
  const re = /https?:\/\/[^"'\\\s<>]+\.pdf(?:\?[^"'\\\s<>]*)?/gi;
  for (const match of html.matchAll(re)) {
    found.add(decodeHtmlEntities(match[0].replace(/&amp;/g, "&")));
  }
  return [...found];
}

export function extractHrefList(html: string, pattern: RegExp): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(/href=["']([^"']+)["']/gi)) {
    const href = decodeHtmlEntities(match[1] ?? "");
    if (!pattern.test(href) || seen.has(href)) continue;
    pattern.lastIndex = 0;
    seen.add(href);
    found.push(href);
  }
  return found;
}

export function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}
