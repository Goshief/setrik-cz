"use client";

import type { FormEvent, ReactNode } from "react";
import { trackEvent } from "@/lib/analytics/client";

export function TrackedAkceFiltersForm({
  children,
  className,
  action,
  formKey,
}: {
  children: ReactNode;
  className?: string;
  action: string;
  formKey: string;
}) {
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    try {
      const data = new FormData(event.currentTarget);
      const filters: string[] = [];
      const store = String(data.get("store") ?? "").trim();
      const category = String(data.get("category") ?? "").trim();
      const sort = String(data.get("sort") ?? "").trim();
      if (store) filters.push("store");
      if (category) filters.push("category");
      if (String(data.get("validity") ?? "").trim()) filters.push("validity");
      if (String(data.get("promo") ?? "").trim()) filters.push("promo");
      if (String(data.get("loyalty") ?? "").trim()) filters.push("loyalty");
      if (String(data.get("min") ?? "").trim()) filters.push("min");
      if (String(data.get("max") ?? "").trim()) filters.push("max");
      if (filters.length > 0) {
        trackEvent("filter_applied", { filters, storeId: store || null, category: category || null });
      }
      if (store) trackEvent("store_selected", { storeId: store });
      if (category) trackEvent("category_selected", { category });
      if (sort) trackEvent("sort_changed", { sort });
    } catch {
      /* never block submit */
    }
  }

  return (
    <form key={formKey} className={className} method="get" action={action} onSubmit={onSubmit}>
      {children}
    </form>
  );
}
