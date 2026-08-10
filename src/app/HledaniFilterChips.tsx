"use client";

import Link from "next/link";
import type { FeedSortMode } from "@/lib/feedSort";
import { buildHledaniHref } from "@/lib/hledaniUrl";
import type { HledaniCardFilter, HledaniTimingFilter } from "@/lib/hledaniUrl";
import { HLEDANI_FILTER_CHIPS } from "./homeCopy";
import styles from "./hledaniPage.module.css";

type Props = {
  query: string;
  currentSort: FeedSortMode;
  cardFilter: HledaniCardFilter;
  timingFilter: HledaniTimingFilter;
};

export function HledaniFilterChips({
  query,
  currentSort,
  cardFilter,
  timingFilter,
}: Props) {
  const q = query.trim();

  function chipHref(chip: (typeof HLEDANI_FILTER_CHIPS)[number]): string {
    if ("sort" in chip && chip.sort) {
      return buildHledaniHref({
        q,
        sort: chip.sort,
        card: cardFilter,
        timing: timingFilter,
      });
    }
    if ("timing" in chip && chip.timing === "soon") {
      return buildHledaniHref({
        q,
        sort: currentSort,
        card: cardFilter,
        timing: "soon",
      });
    }
    if ("card" in chip && chip.card) {
      return buildHledaniHref({
        q,
        sort: currentSort,
        card: chip.card,
        timing: timingFilter,
      });
    }
    return "/hledani";
  }

  function chipActive(chip: (typeof HLEDANI_FILTER_CHIPS)[number]): boolean {
    if (chip.id === "soon") return timingFilter === "soon";
    if (chip.id === "loyalty") return cardFilter === "loyalty";
    if (chip.id === "nocard") return cardFilter === "none";
    if (chip.id === "savings") return currentSort === "savings_desc";
    if (chip.id === "near") return currentSort === "valid_to_asc";
    if (chip.id === "today") return currentSort === "date_desc";
    return false;
  }

  return (
    <div className={styles.chipsRow} role="toolbar" aria-label="Filtry výsledků">
      {HLEDANI_FILTER_CHIPS.map((chip) => (
        <Link
          key={chip.id}
          href={chipHref(chip)}
          className={`${styles.chip} ${chipActive(chip) ? styles.chipActive : ""}`}
        >
          {chip.label}
        </Link>
      ))}
    </div>
  );
}
