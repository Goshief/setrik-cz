import type { PageViewport } from "./leafletPins";

// Only use geometry measured on the same upright PDF as the reviewed offers.
export function previewViewport(ratio: number, reviewed: boolean): PageViewport | null {
  const width = 601.095, height = 1001.82;
  // The actual 360px-high Lidl thumbnail rounds the width up to 217px.
  const rounding = ratio === 217 / 360 ? 1.1 / 360 : 0.002;
  if (!reviewed || !Number.isFinite(ratio) || Math.abs(width / height - ratio) >= rounding) return null;
  return { width, height, convertToViewportRectangle: ([x,y,right,top]) =>
    [x,height-y,right,height-top] };
}

// Look ahead by less than a page. Avoid triggering a second page at start on desktop.
export function forwardMargin(sectionWidth: number) {
  return Math.max(0, Math.min(360, Math.floor(sectionWidth * 0.55)));
}
