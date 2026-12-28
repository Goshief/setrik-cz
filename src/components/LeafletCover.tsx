"use client";

import { useState, type CSSProperties } from "react";
import { leafletCoverApiPath } from "@/lib/activeLeaflet";
import { preparedLeafletCover } from "@/lib/leafletCoverAssets";

type Props = {
  id: string;
  coverHref: string | null;
  retailerName: string;
  imageClassName?: string;
  imageStyle?: CSSProperties;
  priority?: boolean;
  width?: number;
  height?: number;
};

export function LeafletCover({ id, coverHref, retailerName, imageClassName, imageStyle, priority = false, width, height }: Props) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const source = [preparedLeafletCover(id) ? leafletCoverApiPath(id) : null, coverHref].find((candidate): candidate is string => Boolean(candidate && !failedSources.includes(candidate)));
  if (source) {
    return <img src={source} alt={`${retailerName} – první strana letáku`} className={imageClassName} style={imageStyle} width={width} height={height} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" onError={() => setFailedSources(previous => [...previous, source])} />;
  }
  return (
    <div className={imageClassName} style={{...imageStyle,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,background:"#f0fdf4",color:"#166534"}}>
      <span style={{fontWeight:700,fontSize:24}}>{retailerName}</span>
      <span>Otevřít celý leták</span>
    </div>
  );
}
