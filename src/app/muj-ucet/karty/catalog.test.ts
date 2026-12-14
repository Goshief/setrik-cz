import { expect, it } from "vitest";
import { partnerLink } from "./catalog";

it("requires a configured HTTPS affiliate link without embedded credentials", () => {
  expect(partnerLink()).toBeUndefined();
  expect(partnerLink("javascript:alert(1)")).toBeUndefined();
  expect(partnerLink("http://example.test/")).toBeUndefined();
  expect(partnerLink("https://name:password@example.test/")).toBeUndefined();
  expect(partnerLink("https://example.test/link?sid=karty")).toBe("https://example.test/link?sid=karty");
});
