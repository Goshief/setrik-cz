"use client";

import { useState, type CSSProperties } from "react";
import { preparedLeafletCover } from "@/lib/leafletCoverAssets";

type Props = {
  id: string;
  coverHref: string | null;
  retailerName: string;
  imageClassName?: string;
  imageStyle?: CSSProperties;
};

export function LeafletCover({ id, coverHref, retailerName, imageClassName, imageStyle }: Props) {
  const source = preparedLeafletCover(id) ?? coverHref;
  const [failedSource, setFailedSource] = useState<string|null>(null);
  if (source && failedSource !== source) {
    return <img src={source} alt={`${retailerName} – první strana letáku`} className={imageClassName} style={imageStyle} loading="lazy" decoding="async" onError={() => setFailedSource(source)} />;
  }
  return (
    <div className={imageClassName} style={{...imageStyle,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,background:"#f0fdf4",color:"#166534"}}>
      <span style={{fontWeight:700,fontSize:24}}>{retailerName}</span>
      <span>Otevřít celý leták</span>
    </div>
  );
}
