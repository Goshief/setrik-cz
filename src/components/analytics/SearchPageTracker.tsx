"use client";

import { useEffect, useRef } from "react";
import { trackSearch } from "@/lib/analytics/client";

type Props = {
  query?: string;
  resultCount?: number | null;
  storeId?: string | null;
  category?: string | null;
  pathname?: string;
};

export function SearchPageTracker({
  query,
  resultCount,
  storeId,
  category,
  pathname,
}: Props) {
  const lastKey = useRef<string>("");

  useEffect(() => {
    const q = query?.trim() ?? "";
    if (!q) return;
    const key = `${pathname ?? ""}|${q}|${resultCount ?? ""}`;
    if (key === lastKey.current) return;
    lastKey.current = key;
    trackSearch({
      query: q,
      resultCount,
      pathname,
      storeId,
      category,
    });
  }, [query, resultCount, storeId, category, pathname]);

  return null;
}
