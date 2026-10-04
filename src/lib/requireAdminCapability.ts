import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  decideAdminAccess,
  isMissingRoleColumn,
  roleFromStoredValue,
  type AdminCapability,
  type AdminRole,
} from "@/lib/adminPermissions";

type AdminSupabase = Extract<Awaited<ReturnType<typeof requireAdminApi>>, { ok: true }>["supabase"];

export async function readAdminRole(
  supabase: AdminSupabase,
  userId: string,
): Promise<AdminRole> {
  const lookup = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (lookup.error) return "owner";
  return roleFromStoredValue(lookup.data?.role) ?? "partner";
}

export async function requireAdminCapability(
  path: string,
  request: Request,
  capability: AdminCapability,
) {
  const guard = await requireAdminApi(path, request);
  if (!guard.ok) return guard;

  const lookup = await guard.supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", guard.user.id)
    .maybeSingle();
  const roleColumnAvailable = !lookup.error || !isMissingRoleColumn(lookup.error);
  if (lookup.error && !isMissingRoleColumn(lookup.error)) {
    return {
      ok: false as const,
      correlationId: guard.correlationId,
      response: NextResponse.json({ error: "Roli administrátora se nepodařilo ověřit." }, { status: 503 }),
    };
  }
  const decision = decideAdminAccess({
    capability,
    storedRole: lookup.data?.role,
    roleColumnAvailable,
  });
  if (!decision.allowed) {
    return {
      ok: false as const,
      correlationId: guard.correlationId,
      response: NextResponse.json({ error: decision.reason }, { status: 403 }),
    };
  }
  return { ...guard, role: decision.role };
}
