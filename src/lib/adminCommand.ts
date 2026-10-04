export type BranchPatch = {
  id: number;
  branchName: string;
  addressLine: string;
  city: string;
  phone: string;
  isActive: boolean;
};

export function parseBranchPatch(input: Record<string, unknown>): { ok: true; patch: BranchPatch } | { ok: false; error: string } {
  const id = typeof input.id === "number" ? input.id : Number(input.id);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Vyber prodejnu." };
  const branchName = text(input.branchName, 120);
  const addressLine = text(input.addressLine, 180);
  const city = text(input.city, 80);
  const phone = text(input.phone, 40);
  if (branchName.length < 2) return { ok: false, error: "Název prodejny musí mít aspoň 2 znaky." };
  if (city.length < 2) return { ok: false, error: "Vyplň město." };
  if (phone && !/^[0-9+() /\-]{6,40}$/.test(phone)) return { ok: false, error: "Telefon má neplatný tvar." };
  return {
    ok: true,
    patch: {
      id,
      branchName,
      addressLine,
      city,
      phone,
      isActive: input.isActive === true || input.isActive === "true",
    },
  };
}

const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseAdminUserId(value: unknown): { ok: true; userId: string } | { ok: false; error: string } {
  const userId = String(value ?? "").trim().toLowerCase();
  if (!ACCOUNT_ID.test(userId)) return { ok: false, error: "Zadej celé ID účtu." };
  return { ok: true, userId };
}

export const PROMO_BADGE_TYPES = [
  "price_based",
  "urgency_based",
  "popularity_based",
  "personalization_based",
  "sponsored_based",
] as const;

export function parseDisabledBadgeTypes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<string>(PROMO_BADGE_TYPES);
  return [...new Set(value.map((item) => String(item ?? "").trim().toLowerCase()).filter((item) => allowed.has(item)))];
}

export function promoRestorePatch(before: Record<string, unknown>): { ai_enabled?: boolean; disabled_badge_types?: string[] } | null {
  const patch: { ai_enabled?: boolean; disabled_badge_types?: string[] } = {};
  if (typeof before.ai_enabled === "boolean") patch.ai_enabled = before.ai_enabled;
  if (Array.isArray(before.disabled_badge_types)) patch.disabled_badge_types = parseDisabledBadgeTypes(before.disabled_badge_types);
  return patch.ai_enabled == null && !patch.disabled_badge_types ? null : patch;
}

export function seoGapLabel(entry: { contentKey: string; hasSeoTitle: boolean; hasSeoDescription: boolean; hasDraft: boolean }): string | null {
  const missing: string[] = [];
  if (!entry.hasSeoTitle) missing.push("titulek");
  if (!entry.hasSeoDescription) missing.push("popis");
  if (entry.hasDraft) missing.push("nepublikovaný koncept");
  if (missing.length === 0) return null;
  return `${entry.contentKey}: chybí ${missing.join(", ")}.`;
}

function text(value: unknown, max: number): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}
