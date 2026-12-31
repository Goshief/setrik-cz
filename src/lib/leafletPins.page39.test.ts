import { describe, expect, it } from "vitest";
import { pdfBox, pinStyle, productPinStyles, type PageViewport } from "./leafletPins";

// Approved Kaufland flyer, page 39 (2026-12-28 through 2027-01-05).
// These are stored PDF-space rectangles, not measured browser hit targets.
const approved = [
  { id: 2202, box: { x: 301.88962, y: 433.02743, width: 129.9335, height: 53.23996 } },
  { id: 2203, box: { x: 448.44083, y: 433.41513, width: 118.9584, height: 50.83996 } },
  { id: 2224, box: { x: 82.16811, y: 49.63922, width: 66.8948364, height: 113.4073 } },
  { id: 2219, box: { x: 454.11011, y: 45.35212, width: 111.91905, height: 53.24 } },
];

function viewport(scale: number): PageViewport {
  return {
    width: 595 * scale,
    height: 842 * scale,
    convertToViewportRectangle: ([x1, y1, x2, y2]) =>
      [x1 * scale, (842 - y1) * scale, x2 * scale, (842 - y2) * scale],
  };
}

describe("approved page 39 PDF pin geometry", () => {
  it("keeps all four approved candidate boxes valid", () => {
    for (const candidate of approved) {
      expect(pdfBox(candidate.box)).toHaveLength(4);
    }
    expect(approved.map((candidate) => candidate.id)).toEqual([2202, 2203, 2224, 2219]);
  });

  it.each([360 / 595, 390 / 595, 768 / 595, 1])(
    "produces four usable, non-overlapping targets at scale %s",
    (scale) => {
      const view = viewport(scale);
      const boxes = approved.map((candidate) => pdfBox(candidate.box));
      const styles = productPinStyles(boxes.map((box) => ({ box })), view);
      expect(styles).toHaveLength(4);
      const rects = styles.map((style, index) => {
        expect(style).not.toBeNull();
        expect(pinStyle(boxes[index], view)).not.toBeNull();
        const left = parseFloat(style!.left);
        const top = parseFloat(style!.top);
        const right = left + parseFloat(style!.width);
        const bottom = top + parseFloat(style!.height);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThanOrEqual(100);
        expect(bottom).toBeLessThanOrEqual(100);
        expect(right).toBeGreaterThan(left);
        expect(bottom).toBeGreaterThan(top);
        return { left, top, right, bottom };
      });
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          expect(overlapX <= 0 || overlapY <= 0).toBe(true);
        }
      }
    },
  );
});
