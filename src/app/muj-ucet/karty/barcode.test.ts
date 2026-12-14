import { expect, it } from "vitest";
import { loyaltyBarcode } from "./barcode";

it("encodes the guards and parity of an EAN-13 code", () => {
  const bits = loyaltyBarcode("4006381333931", "ean13");
  expect(bits).toBe("101" + "000110101001110101111011110100010010110011" +
    "01010" + "100001010000101000010111010010000101100110" + "101");
});

it("preserves UPC-A leading zeros and validates the chosen format", () => {
  expect(loyaltyBarcode("036000291452", "upca")).toBe(loyaltyBarcode("0036000291452", "ean13"));
  expect(loyaltyBarcode("96385074", "ean8")).toHaveLength(67);
  expect(loyaltyBarcode("96385075", "ean8")).toBeNull();
  expect(loyaltyBarcode("96385074", "number")).toBeNull();
});
