import { validateCmsHref } from "@/lib/cmsLinks";
import type { CmsFieldErrors } from "@/lib/cmsNavigation";

export const CMS_SITE_SETTINGS_KEY = "site.settings";

export type CmsSiteSettings = {
  name: string;
  description: string;
  contactEmail: string;
  legalHref: string;
  logoUrl: string;
  faviconUrl: string;
  defaultShareImageUrl: string;
};

export const DEFAULT_SITE_SETTINGS: CmsSiteSettings = {
  name: "Šetřík",
  description:
    "Sledujeme aktuální letákové nabídky napříč obchody a pomáháme se orientovat v akcích na jednom místě.",
  contactEmail: "",
  legalHref: "/podminky",
  logoUrl: "",
  faviconUrl: "",
  defaultShareImageUrl: "",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalUrl(raw: unknown, field: string, errors: CmsFieldErrors): string {
  if (raw == null || raw === "") return "";
  if (typeof raw !== "string") {
    errors[field] = "Neplatná hodnota URL.";
    return "";
  }
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const check = validateCmsHref(trimmed);
  if (!check.ok) {
    errors[field] = check.error;
    return "";
  }
  return check.href;
}

export function parseSiteSettings(
  raw: string | null | undefined,
): { settings: CmsSiteSettings; parseError: string | null } {
  if (raw == null || raw.trim() === "") {
    return { settings: { ...DEFAULT_SITE_SETTINGS }, parseError: null };
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) {
      return {
        settings: { ...DEFAULT_SITE_SETTINGS },
        parseError: "Nastavení webu musí být JSON objekt.",
      };
    }
    return {
      settings: {
        name:
          typeof parsed.name === "string" && parsed.name.trim()
            ? parsed.name.trim()
            : DEFAULT_SITE_SETTINGS.name,
        description:
          typeof parsed.description === "string" && parsed.description.trim()
            ? parsed.description.trim()
            : DEFAULT_SITE_SETTINGS.description,
        contactEmail:
          typeof parsed.contactEmail === "string" ? parsed.contactEmail.trim() : "",
        legalHref:
          typeof parsed.legalHref === "string" && parsed.legalHref.trim()
            ? parsed.legalHref.trim()
            : DEFAULT_SITE_SETTINGS.legalHref,
        logoUrl: typeof parsed.logoUrl === "string" ? parsed.logoUrl.trim() : "",
        faviconUrl: typeof parsed.faviconUrl === "string" ? parsed.faviconUrl.trim() : "",
        defaultShareImageUrl:
          typeof parsed.defaultShareImageUrl === "string"
            ? parsed.defaultShareImageUrl.trim()
            : "",
      },
      parseError: null,
    };
  } catch {
    return {
      settings: { ...DEFAULT_SITE_SETTINGS },
      parseError: "JSON nastavení je poškozený — použity výchozí hodnoty.",
    };
  }
}

export function validateSiteSettingsPayload(
  raw: unknown,
): { ok: true; value: string; settings: CmsSiteSettings } | { ok: false; fieldErrors: CmsFieldErrors } {
  if (!isRecord(raw)) {
    return { ok: false, fieldErrors: { settings: "Očekáván objekt nastavení." } };
  }
  const fieldErrors: CmsFieldErrors = {};
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const description = typeof raw.description === "string" ? raw.description.trim() : "";
  const contactEmail = typeof raw.contactEmail === "string" ? raw.contactEmail.trim() : "";

  if (!name) fieldErrors.name = "Zadejte název webu.";
  else if (name.length > 80) fieldErrors.name = "Název smí mít nejvýše 80 znaků.";
  if (!description) fieldErrors.description = "Zadejte popis webu.";
  else if (description.length > 320) fieldErrors.description = "Popis smí mít nejvýše 320 znaků.";

  if (contactEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      fieldErrors.contactEmail = "Neplatný e-mail kontaktu.";
    }
  }

  const legalHref = optionalUrl(raw.legalHref ?? "/podminky", "legalHref", fieldErrors);
  const logoUrl = optionalUrl(raw.logoUrl, "logoUrl", fieldErrors);
  const faviconUrl = optionalUrl(raw.faviconUrl, "faviconUrl", fieldErrors);
  const defaultShareImageUrl = optionalUrl(
    raw.defaultShareImageUrl,
    "defaultShareImageUrl",
    fieldErrors,
  );

  if (!legalHref && !fieldErrors.legalHref) {
    fieldErrors.legalHref = "Zadejte odkaz na právní dokument.";
  }

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  const settings: CmsSiteSettings = {
    name,
    description,
    contactEmail,
    legalHref: legalHref || "/podminky",
    logoUrl,
    faviconUrl,
    defaultShareImageUrl,
  };
  return { ok: true, settings, value: JSON.stringify(settings) };
}
