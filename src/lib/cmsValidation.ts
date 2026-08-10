import { getContentDefinition } from "@/lib/contentRegistry";
import {
  CMS_FOOTER_ITEMS_KEY,
  CMS_NAV_ITEMS_KEY,
  validateCmsNavItemsPayload,
} from "@/lib/cmsNavigation";
import {
  CMS_HOME_BLOCKS_KEY,
  validateHomeBlocksPayload,
} from "@/lib/cmsHomepageBlocks";
import {
  CMS_SITE_SETTINGS_KEY,
  validateSiteSettingsPayload,
} from "@/lib/cmsSiteSettings";
import {
  CMS_HOMEPAGE_OFFER_ORDER_KEY,
  validateHomepageOfferOrderPayload,
} from "@/lib/cmsHomepageOfferOrder";

export class ContentValidationError extends Error {
  fieldErrors: Record<string, string>;
  status: number;

  constructor(fieldErrors: Record<string, string>, status = 400) {
    const first = Object.values(fieldErrors)[0] ?? "Neplatná data.";
    super(first);
    this.name = "ContentValidationError";
    this.fieldErrors = fieldErrors;
    this.status = status;
  }
}

export class ContentConflictError extends Error {
  status = 409;

  constructor(message = "Záznam byl mezitím změněn jiným uživatelem. Načtěte znovu a zkuste znovu.") {
    super(message);
    this.name = "ContentConflictError";
  }
}

/** Validate a content write before hitting the DB. Returns the normalized string value. */
export function validateContentWrite(params: {
  contentKey: string;
  action: "draft" | "override" | "publish" | "seo" | "rollback";
  value?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
}): { value: string } {
  const definition = getContentDefinition(params.contentKey);
  if (!definition) {
    throw new ContentValidationError({
      contentKey: "Neznámý klíč obsahu — zápis není povolen.",
    });
  }

  if (params.action === "seo") {
    const fieldErrors: Record<string, string> = {};
    if (params.seoTitle != null && params.seoTitle.length > 120) {
      fieldErrors.seoTitle = "SEO title smí mít nejvýše 120 znaků.";
    }
    if (params.seoDescription != null && params.seoDescription.length > 320) {
      fieldErrors.seoDescription = "Meta description smí mít nejvýše 320 znaků.";
    }
    if (Object.keys(fieldErrors).length) throw new ContentValidationError(fieldErrors);
    return { value: "" };
  }

  if (params.action === "rollback") {
    return { value: "" };
  }

  const rawValue = params.value ?? "";

  if (params.contentKey === CMS_NAV_ITEMS_KEY || params.contentKey === CMS_FOOTER_ITEMS_KEY) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawValue);
    } catch {
      throw new ContentValidationError({ value: "Neplatný JSON navigace." });
    }
    const placement = params.contentKey === CMS_FOOTER_ITEMS_KEY ? "footer" : "main";
    const result = validateCmsNavItemsPayload(parsed, placement);
    if (!result.ok) throw new ContentValidationError(result.fieldErrors);
    return { value: result.value };
  }

  if (params.contentKey === CMS_HOME_BLOCKS_KEY) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawValue);
    } catch {
      throw new ContentValidationError({ value: "Neplatný JSON homepage bloků." });
    }
    const result = validateHomeBlocksPayload(parsed);
    if (!result.ok) throw new ContentValidationError(result.fieldErrors);
    return { value: result.value };
  }

  if (params.contentKey === CMS_SITE_SETTINGS_KEY) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawValue);
    } catch {
      throw new ContentValidationError({ value: "Neplatný JSON nastavení webu." });
    }
    const result = validateSiteSettingsPayload(parsed);
    if (!result.ok) throw new ContentValidationError(result.fieldErrors);
    return { value: result.value };
  }

  if (params.contentKey === CMS_HOMEPAGE_OFFER_ORDER_KEY) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawValue);
    } catch {
      throw new ContentValidationError({ value: "Neplatný JSON pořadí homepage." });
    }
    const result = validateHomepageOfferOrderPayload(parsed);
    if (!result.ok) throw new ContentValidationError(result.fieldErrors);
    return { value: result.value };
  }

  if (typeof rawValue !== "string") {
    throw new ContentValidationError({ value: "Hodnota musí být text." });
  }
  if (rawValue.length > 20_000) {
    throw new ContentValidationError({ value: "Text je příliš dlouhý (max. 20 000 znaků)." });
  }

  return { value: rawValue };
}
