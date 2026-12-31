import { describe, expect, it } from "vitest";
import { pdfBox, pinStyle, productPinStyles, type PageViewport } from "./leafletPins";

// Kaufland page 1: the only approved candidate is offer 2211.
// The other 18 candidates remain quarantined and are not public pins.
const approvedBox = {
  x: 450.70862,
  y: 519.25561,
  width: 110.33673,
  height: 48.44,
};

function viewport(width: number): PageViewport {
  const scale = width / 595;
  return {
    width,
    height: 842 * scale,
    convertToViewportRectangle: ([x1, y1, x2, y2]) =>
      [x1 * scale, (842 - y1) * scale, x2 * scale, (842 - y2) * scale],
  };
}

describe("Kaufland page 1 approved pin", () => {
  it("uses the approved PDF-space rectangle for offer 2211", () => {
    expect(pdfBox(approvedBox)).toEqual([
      approvedBox.x,
      approvedBox.y,
      approvedBox.x + approvedBox.width,
      approvedBox.y + approvedBox.height,
    ]);
  });

  it.each([360, 390, 768, 1190])(
    "creates one usable clickable region at %i px",
    (width) => {
      const view = viewport(width);
      const box = pdfBox(approvedBox);
      const base = pinStyle(box, view);
      expect(base).not.toBeNull();
      const styles = productPinStyles([{ box }], view);
      expect(styles).toHaveLength(1);
      const style = styles[0];
      expect(style).not.toBeNull();
      // A click region must match the PDF bbox, not a 32%-wide search area.
      for (const key of ["left", "top", "width", "height"] as const) {
        expect(parseFloat(style![key])).toBeCloseTo(parseFloat(base![key]), 8);
      }
      expect(parseFloat(style!.width)).toBeLessThan(20);
      expect(parseFloat(style!.height)).toBeLessThan(6);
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
    },
  );
});
