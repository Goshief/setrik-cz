import { describe, expect, it } from "vitest";
import {
  ContentConflictError,
  ContentValidationError,
  validateContentWrite,
} from "@/lib/cmsValidation";
import { CMS_NAV_ITEMS_KEY } from "@/lib/cmsNavigation";
import { CMS_SITE_SETTINGS_KEY } from "@/lib/cmsSiteSettings";

describe("cmsValidation", () => {
  it("rejects unknown content keys with Czech error", () => {
    expect(() =>
      validateContentWrite({
        contentKey: "not.a.real.key",
        action: "draft",
        value: "x",
      }),
    ).toThrow(ContentValidationError);
  });

  it("rejects dangerous nav href schemes", () => {
    expect(() =>
      validateContentWrite({
        contentKey: CMS_NAV_ITEMS_KEY,
        action: "publish",
        value: JSON.stringify([
          {
            id: "x",
            label: "Test",
            href: "javascript:alert(1)",
            enabled: true,
            order: 1,
            placement: "main",
          },
        ]),
      }),
    ).toThrow(/schéma|javascript|odkaz/i);
  });

  it("accepts valid site settings payload", () => {
    const result = validateContentWrite({
      contentKey: CMS_SITE_SETTINGS_KEY,
      action: "draft",
      value: JSON.stringify({
        name: "Šetřík",
        description: "Popis webu pro test.",
        contactEmail: "test@example.com",
        legalHref: "/podminky",
        logoUrl: "",
        faviconUrl: "",
        defaultShareImageUrl: "",
      }),
    });
    expect(result.value).toContain("Šetřík");
  });

  it("ContentConflictError uses 409", () => {
    const error = new ContentConflictError();
    expect(error.status).toBe(409);
  });
});
