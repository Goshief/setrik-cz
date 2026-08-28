/**
 * Centralized authorization helpers for Šetřík /admin.
 *
 * Authority remains `admin_users` / `is_admin()` via `requireAdminPage` and
 * `requireAdminApi`. This module does **not** grant access from client state.
 * Granular RBAC is not implemented yet; every helper is fail-closed unless a
 * server guard already allowed the actor.
 */

export const ADMIN_PERMISSIONS = {
  adminFull: "admin.full",
  dashboardRead: "admin.dashboard.read",
  analyticsRead: "admin.analytics.read",
  dataRead: "admin.data.read",
  contentRead: "admin.content.read",
  contentWrite: "admin.content.write",
  operationsRead: "admin.operations.read",
  auditRead: "admin.audit.read",
  usersRead: "admin.users.read",
} as const;

export type AdminPermission =
  (typeof ADMIN_PERMISSIONS)[keyof typeof ADMIN_PERMISSIONS];

export type AdminActor = {
  id: string;
  email?: string | null;
};

/**
 * Future RBAC hook. Until a roles table exists, any actor that already passed
 * `requireAdminApi` / `requireAdminPage` has full admin permission.
 * Do not call this from Client Components as the only gate.
 */
export function actorHasPermission(
  actor: AdminActor | null | undefined,
  permission: AdminPermission,
): boolean {
  void permission;
  return Boolean(actor?.id);
}

export function assertServerPermission(
  actor: AdminActor | null | undefined,
  permission: AdminPermission,
): void {
  if (!actorHasPermission(actor, permission)) {
    throw new AdminPermissionError(permission);
  }
}

export class AdminPermissionError extends Error {
  readonly code = "FORBIDDEN" as const;
  readonly permission: AdminPermission;

  constructor(permission: AdminPermission) {
    super("Forbidden");
    this.name = "AdminPermissionError";
    this.permission = permission;
  }
}
