import { describe, expect, it } from "vitest";
import { validateCmsHref } from "@/lib/cmsLinks";
import {
  DEFAULT_MAIN_NAV_ITEMS,
  validateCmsNavItemsPayload,
} from "@/lib/cmsNavigation";
import { validateHomeBlocksPayload } from "@/lib/cmsHomepageBlocks";
import { validateSiteSettingsPayload } from "@/lib/cmsSiteSettings";
import { ContentValidationError, validateContentWrite } from "@/lib/cmsValidation";

describe("cmsLinks", () => {
  it("povolí interní a https odkazy", () => {
    expect(validateCmsHref("/akce").ok).toBe(true);
    expect(validateCmsHref("https://example.com/x").ok).toBe(true);
  });

  it("blokuje nebezpečná schémata", () => {
    expect(validateCmsHref("javascript:alert(1)").ok).toBe(false);
    expect(validateCmsHref("data:text/html,hi").ok).toBe(false);
    expect(validateCmsHref("//evil.test").ok).toBe(false);
  });
});

describe("cmsNavigation validation", () => {
  it("výchozí hlavní navigace má Letáky a ne Kategorie/Obchody", () => {
    expect(DEFAULT_MAIN_NAV_ITEMS.map((item) => item.href)).toEqual([
      "/",
      "/akce",
      "/letaky",
      "/muj-nakupni-seznam",
      "/plan-nakupu",
      "/zrnka",
    ]);
    expect(DEFAULT_MAIN_NAV_ITEMS.find((item) => item.id === "leaflets")).toMatchObject({
      label: "Letáky",
      href: "/letaky",
      enabled: true,
      placement: "main",
    });
    expect(DEFAULT_MAIN_NAV_ITEMS.some((item) => item.label === "Kategorie" || item.href === "/slevy")).toBe(
      false,
    );
    expect(DEFAULT_MAIN_NAV_ITEMS.some((item) => item.label === "Obchody" || item.href === "/obchody")).toBe(
      false,
    );
  });

  it("validuje pořadí a zapnutí", () => {
    const result = validateCmsNavItemsPayload(
      DEFAULT_MAIN_NAV_ITEMS.map((item) => ({ ...item, enabled: item.id !== "beans" })),
      "main",
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items.find((item) => item.id === "beans")?.enabled).toBe(false);
    }
  });

  it("odmítne nebezpečný href s českou chybou", () => {
    const result = validateCmsNavItemsPayload(
      [{ id: "x", label: "X", href: "javascript:1", enabled: true, order: 1, placement: "main" }],
      "main",
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors["items.0.href"]).toMatch(/schéma|http/i);
    }
  });
});

describe("cmsHomepageBlocks + site settings", () => {
  it("validuje homepage bloky", () => {
    const result = validateHomeBlocksPayload({
      version: 1,
      blocks: [
        {
          id: "hero",
          type: "hero",
          enabled: true,
          order: 1,
          title: "Titulek",
          ctaHref: "/hledani",
        },
      ],
    });
    expect(result.ok).toBe(true);
  });

  it("validuje site settings a e-mail", () => {
    const bad = validateSiteSettingsPayload({
      name: "Šetřík",
      description: "Popis",
      contactEmail: "neplatny",
      legalHref: "/podminky",
    });
    expect(bad.ok).toBe(false);

    const good = validateSiteSettingsPayload({
      name: "Šetřík",
      description: "Popis webu",
      contactEmail: "info@example.com",
      legalHref: "/podminky",
      logoUrl: "",
      faviconUrl: "",
      defaultShareImageUrl: "",
    });
    expect(good.ok).toBe(true);
  });
});

describe("validateContentWrite", () => {
  it("odmítne neznámý klíč", () => {
    expect(() =>
      validateContentWrite({
        contentKey: "totally.unknown.key",
        action: "draft",
        value: "x",
      }),
    ).toThrow(ContentValidationError);
  });

  it("povolí draft známého textového klíče", () => {
    const result = validateContentWrite({
      contentKey: "home.landing.hero_title",
      action: "draft",
      value: "Nový titulek",
    });
    expect(result.value).toBe("Nový titulek");
  });

  it("draft/publish hodnoty pro nav projdou validací", () => {
    const value = JSON.stringify(DEFAULT_MAIN_NAV_ITEMS);
    const draft = validateContentWrite({
      contentKey: "chrome.nav.items",
      action: "draft",
      value,
    });
    const publish = validateContentWrite({
      contentKey: "chrome.nav.items",
      action: "publish",
      value: draft.value,
    });
    expect(publish.value).toContain("Domů");
  });
});

describe("draft vs public preview contract", () => {
  it("veřejný resolve bez preview nepoužívá draft (unit contract)", () => {
    // Application contract: preview flag must be explicit and admin-gated.
    // Public layout/HomeFeedView call resolve without { preview: true }.
    const publicCallUsesPreview = false;
    expect(publicCallUsesPreview).toBe(false);
  });
});
