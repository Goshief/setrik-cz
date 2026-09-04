"use client";

import { useState } from "react";

export function leafletCoverShowsFallback(
  coverHref: string | null | undefined,
  loadFailed: boolean,
): boolean {
  return !coverHref?.trim() || loadFailed;
}

export function LeafletCoverImage({
  coverHref,
  retailerName,
  imageClassName,
  fallbackClassName,
}: {
  coverHref: string | null;
  retailerName: string;
  imageClassName: string;
  fallbackClassName: string;
}) {
  const [loadFailed, setLoadFailed] = useState(false);
  const href = coverHref?.trim() ?? "";

  if (leafletCoverShowsFallback(href, loadFailed)) {
    return <span className={fallbackClassName}>{retailerName}</span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- cover API 302; onError hides a 404 without linking /obchody
    <img
      src={href}
      alt=""
      className={imageClassName}
      loading="lazy"
      onError={() => setLoadFailed(true)}
    />
  );
}
