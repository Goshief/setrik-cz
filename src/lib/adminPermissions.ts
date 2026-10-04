/**
 * Role administrace a oprávnění podle modulu.
 * Rozhodnutí je čisté, aby ho šlo ověřit bez databáze.
 * Server ho aplikuje až po úspěšném přihlášení administrátora.
 */

export const ADMIN_ROLES = [
  "owner",
  "content",
  "offers",
  "marketing",
  "analyst",
  "support",
  "finance",
  "technical",
  "partner",
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_CAPABILITIES = [
  "leaflets.write",
  "leaflets.publish",
  "products.write",
  "offers.write",
  "media.write",
  "content.write",
  "imports.preview",
  "data.check",
  "history.restore",
] as const;

export type AdminCapability = (typeof ADMIN_CAPABILITIES)[number];

const ALL_CAPABILITIES = [...ADMIN_CAPABILITIES];

const ROLE_CAPABILITIES: Record<AdminRole, readonly AdminCapability[]> = {
  owner: ALL_CAPABILITIES,
  content: ["content.write", "media.write"],
  offers: [
    "leaflets.write",
    "leaflets.publish",
    "products.write",
    "offers.write",
    "media.write",
    "imports.preview",
    "data.check",
    "history.restore",
  ],
  marketing: ["content.write", "media.write"],
  analyst: ["imports.preview", "data.check"],
  support: ["data.check"],
  finance: [],
  technical: ["imports.preview", "data.check", "history.restore", "media.write"],
  partner: [],
};

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  owner: "Vlastník",
  content: "Správce obsahu",
  offers: "Správce nabídek",
  marketing: "Marketing",
  analyst: "Analytik",
  support: "Podpora",
  finance: "Finance",
  technical: "Technický správce",
  partner: "Partner",
};

export function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" && (ADMIN_ROLES as readonly string[]).includes(value);
}

/**
 * Prázdná role u existujícího administrátora je vlastník.
 * Neznámý text je odmítnutý. Chybějící sloupec řeší volající zvlášť.
 */
export function roleFromStoredValue(value: unknown): AdminRole | null {
  if (value == null || (typeof value === "string" && value.trim() === "")) return "owner";
  return isAdminRole(value) ? value : null;
}

export function roleAllows(role: AdminRole, capability: AdminCapability): boolean {
  return ROLE_CAPABILITIES[role].includes(capability);
}

export function decideAdminAccess(input: {
  capability: AdminCapability;
  storedRole: unknown;
  roleColumnAvailable: boolean;
}): { allowed: true; role: AdminRole } | { allowed: false; role: AdminRole | null; reason: string } {
  if (!input.roleColumnAvailable) {
    return { allowed: true, role: "owner" };
  }
  const role = roleFromStoredValue(input.storedRole);
  if (!role) {
    return { allowed: false, role: null, reason: "Neznámá role administrátora." };
  }
  if (!roleAllows(role, input.capability)) {
    return {
      allowed: false,
      role,
      reason: `Role ${ADMIN_ROLE_LABELS[role]} tuhle operaci nemá povolenou.`,
    };
  }
  return { allowed: true, role };
}

export function isMissingRoleColumn(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  const code = (error.code ?? "").toLowerCase();
  return (
    code === "42703" ||
    message.includes("42703") ||
    (message.includes("role") && (message.includes("does not exist") || message.includes("schema cache")))
  );
}
