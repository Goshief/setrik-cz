import { validateCmsHref } from "@/lib/cmsLinks";

export type CmsNavPlacement = "main" | "footer";

export type CmsNavItem = {
  id: string;
  label: string;
  href: string;
  enabled: boolean;
  order: number;
  placement: CmsNavPlacement;
};

export const CMS_NAV_ITEMS_KEY = "chrome.nav.items";
export const CMS_FOOTER_ITEMS_KEY = "chrome.footer.items";

export const DEFAULT_MAIN_NAV_ITEMS: CmsNavItem[] = [
  { id: "home", label: "Domů", href: "/", enabled: true, order: 1, placement: "main" },
  { id: "deals", label: "Akce", href: "/akce", enabled: true, order: 2, placement: "main" },
  { id: "leaflets", label: "Letáky", href: "/letaky", enabled: true, order: 3, placement: "main" },
  {
    id: "shopping_list",
    label: "Nákupní seznam",
    href: "/muj-nakupni-seznam",
    enabled: true,
    order: 4,
    placement: "main",
  },
  { id: "map", label: "Mapa výhod", href: "/mapa", enabled: true, order: 5, placement: "main" },
  {
    id: "shopping_plan",
    label: "Plán nákupu",
    href: "/plan-nakupu",
    enabled: true,
    order: 6,
    placement: "main",
  },
  { id: "beans", label: "Zrnka", href: "/zrnka", enabled: true, order: 7, placement: "main" },
];

export const DEFAULT_FOOTER_ITEMS: CmsNavItem[] = [
  {
    id: "legal",
    label: "Podmínky užívání",
    href: "/podminky",
    enabled: true,
    order: 1,
    placement: "footer",
  },
  {
    id: "privacy",
    label: "Ochrana osobních údajů",
    href: "/soukromi",
    enabled: true,
    order: 2,
    placement: "footer",
  },
  {
    id: "cookies",
    label: "Zásady používání cookies",
    href: "/cookies",
    enabled: true,
    order: 3,
    placement: "footer",
  },
];

export type CmsFieldErrors = Record<string, string>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeItem(raw: unknown, index: number): { item: CmsNavItem | null; errors: CmsFieldErrors } {
  if (!isRecord(raw)) {
    return { item: null, errors: { [`items.${index}`]: "Položka musí být objekt." } };
  }
  const errors: CmsFieldErrors = {};
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const label = typeof raw.label === "string" ? raw.label.trim() : "";
  const hrefRaw = typeof raw.href === "string" ? raw.href : "";
  const enabled = raw.enabled !== false;
  const order =
    typeof raw.order === "number" && Number.isFinite(raw.order) ? raw.order : index + 1;
  const placement = raw.placement === "footer" ? "footer" : "main";

  if (!id) errors[`items.${index}.id`] = "Chybí identifikátor položky.";
  if (!label) errors[`items.${index}.label`] = "Zadejte český název položky.";
  else if (label.length > 80) errors[`items.${index}.label`] = "Název smí mít nejvýše 80 znaků.";

  const hrefCheck = validateCmsHref(hrefRaw);
  if (!hrefCheck.ok) errors[`items.${index}.href`] = hrefCheck.error;

  if (Object.keys(errors).length) return { item: null, errors };

  return {
    item: {
      id,
      label,
      href: hrefCheck.ok ? hrefCheck.href : hrefRaw,
      enabled,
      order,
      placement,
    },
    errors: {},
  };
}

export function parseCmsNavItems(
  raw: string | null | undefined,
  fallback: CmsNavItem[],
): { items: CmsNavItem[]; parseError: string | null } {
  if (raw == null || raw.trim() === "") {
    return { items: fallback.map((item) => ({ ...item })), parseError: null };
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return { items: fallback.map((item) => ({ ...item })), parseError: "Navigace musí být JSON pole." };
    }
    const items: CmsNavItem[] = [];
    for (let index = 0; index < parsed.length; index += 1) {
      const { item, errors } = normalizeItem(parsed[index], index);
      if (!item) {
        return {
          items: fallback.map((row) => ({ ...row })),
          parseError: Object.values(errors)[0] ?? "Neplatná položka navigace.",
        };
      }
      items.push(item);
    }
    return { items: sortNavItems(items), parseError: null };
  } catch {
    return {
      items: fallback.map((item) => ({ ...item })),
      parseError: "JSON navigace je poškozený — použity výchozí položky.",
    };
  }
}

export function validateCmsNavItemsPayload(
  raw: unknown,
  placement: CmsNavPlacement,
): { ok: true; items: CmsNavItem[]; value: string } | { ok: false; fieldErrors: CmsFieldErrors } {
  if (!Array.isArray(raw)) {
    return { ok: false, fieldErrors: { items: "Očekáváno pole položek." } };
  }
  if (raw.length === 0) {
    return { ok: false, fieldErrors: { items: "Přidejte alespoň jednu položku." } };
  }
  if (raw.length > 30) {
    return { ok: false, fieldErrors: { items: "Maximálně 30 položek." } };
  }

  const fieldErrors: CmsFieldErrors = {};
  const items: CmsNavItem[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < raw.length; index += 1) {
    const { item, errors } = normalizeItem(raw[index], index);
    Object.assign(fieldErrors, errors);
    if (!item) continue;
    if (item.placement !== placement) {
      fieldErrors[`items.${index}.placement`] = `Položka musí mít placement „${placement}“.`;
    }
    if (seen.has(item.id)) {
      fieldErrors[`items.${index}.id`] = "Duplicitní identifikátor položky.";
    }
    seen.add(item.id);
    items.push({ ...item, placement });
  }

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  const sorted = sortNavItems(items);
  return { ok: true, items: sorted, value: JSON.stringify(sorted) };
}

export function sortNavItems(items: CmsNavItem[]): CmsNavItem[] {
  return [...items].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, "cs"));
}

export function visibleNavItems(items: CmsNavItem[]): CmsNavItem[] {
  return sortNavItems(items.filter((item) => item.enabled));
}

export function serializeCmsNavItems(items: CmsNavItem[]): string {
  return JSON.stringify(sortNavItems(items));
}
