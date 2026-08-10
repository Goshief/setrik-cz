/** Safe link helpers for CMS nav/footer/homepage CTAs. */

const DANGEROUS_SCHEMES = /^(javascript|data|vbscript|file|blob):/i;

export type CmsLinkValidation =
  | { ok: true; href: string }
  | { ok: false; error: string };

/** Internal path (`/…`) or http(s) URL; blocks dangerous schemes. */
export function validateCmsHref(raw: string): CmsLinkValidation {
  const href = raw.trim();
  if (!href) {
    return { ok: false, error: "Odkaz nesmí být prázdný." };
  }
  if (DANGEROUS_SCHEMES.test(href)) {
    return { ok: false, error: "Nepovolené schéma odkazu (javascript/data/file…)." };
  }
  if (href.startsWith("/")) {
    if (href.startsWith("//")) {
      return { ok: false, error: "Odkaz nesmí začínat na //." };
    }
    if (href.includes("\\") || href.includes("\0")) {
      return { ok: false, error: "Interní odkaz obsahuje nepovolené znaky." };
    }
    return { ok: true, href };
  }
  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, error: "Externí odkaz musí používat http nebo https." };
    }
    return { ok: true, href: url.toString() };
  } catch {
    return { ok: false, error: "Neplatný formát odkazu." };
  }
}

export function isExternalCmsHref(href: string): boolean {
  return /^https?:\/\//i.test(href.trim());
}
