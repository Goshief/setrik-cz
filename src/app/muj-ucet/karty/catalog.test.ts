import { expect, it } from "vitest";
import { findCardPrograms, partnerLink, programForStore } from "./catalog";

it("requires a configured HTTPS affiliate link without embedded credentials", () => {
  expect(partnerLink()).toBeUndefined();
  expect(partnerLink("javascript:alert(1)")).toBeUndefined();
  expect(partnerLink("http://example.test/")).toBeUndefined();
  expect(partnerLink("https://name:password@example.test/")).toBeUndefined();
  expect(partnerLink("https://example.test/link?sid=karty")).toBe("https://example.test/link?sid=karty");
});

it("finds stores without accents and recognizes existing saved card names", () => {
  expect(findCardPrograms("  MUJ albert " ).map((program) => program.id)).toEqual(["albert"]);
  expect(findCardPrograms("unknown shop")).toEqual([]);
  expect(programForStore("billa")?.name).toBe("BILLA klub");
  expect(programForStore("Tesco Clubcard")?.id).toBe("tesco");
  expect(programForStore("Vlastní obchod")).toBeUndefined();
});
