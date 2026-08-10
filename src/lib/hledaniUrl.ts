import type { FeedSortMode } from "@/lib/feedSort";

export type HledaniCardFilter = "" | "loyalty" | "none";
export type HledaniTimingFilter = "" | "soon";

export function buildHledaniHref(opts: {
  q: string;
  sort?: FeedSortMode;
  card?: HledaniCardFilter;
  timing?: HledaniTimingFilter;
  nabidka?: string;
}): string {
  const p = new URLSearchParams();
  const q = opts.q.trim();
  if (q) p.set("q", q);
  if (opts.sort) p.set("sort", opts.sort);
  if (opts.card) p.set("card", opts.card);
  if (opts.timing) p.set("timing", opts.timing);
  if (opts.nabidka) p.set("nabidka", opts.nabidka);
  const s = p.toString();
  return s ? `/hledani?${s}` : "/hledani";
}
