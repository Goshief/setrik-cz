/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, type CSSProperties } from "react";
import { leafletFileApiPath } from "@/lib/activeLeaflet";

type Props = {
  id: string;
  coverHref: string | null;
  retailerName: string;
  imageClassName?: string;
  imageStyle?: CSSProperties;
};

export function LeafletCover({ id, coverHref, retailerName, imageClassName, imageStyle }: Props) {
  const [coverFailed, setCoverFailed] = useState(false);
  if (coverHref && !coverFailed) {
    return <img src={coverHref} alt={`${retailerName} – první strana letáku`} className={imageClassName} style={imageStyle} loading="lazy" decoding="async" onError={() => setCoverFailed(true)} />;
  }
  return (
    <iframe
      title={`${retailerName} – první strana letáku`}
      src={`${leafletFileApiPath(id)}#page=1&toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
      loading="lazy"
      tabIndex={-1}
      aria-hidden="true"
      style={{ width: "100%", height: "100%", border: 0, pointerEvents: "none", background: "#fff" }}
    />
  );
}
