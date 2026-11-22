import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { toAdminAccount, type AdminAccount } from "@/lib/adminAccounts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const privateResponse = { headers: { "Cache-Control": "private, no-store" } };
const pageSize = 1000;

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/accounts", request);
  if (!guard.ok) return guard.response;

  try {
    const admin = getSupabaseAdmin();
    const accounts = new Map<string, AdminAccount>();

    for (let page = 1; page <= 20; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: pageSize });
      if (error) throw error;

      for (const user of data.users) accounts.set(user.id, toAdminAccount(user));
      if (data.users.length < pageSize || data.nextPage === null) {
        return NextResponse.json({
          accounts: [...accounts.values()].sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)),
        }, privateResponse);
      }
    }
  } catch {
    return NextResponse.json({ error: "Účty se nepodařilo načíst. Zkuste to později." }, {
      ...privateResponse,
      status: 503,
    });
  }

  return NextResponse.json({ error: "Účtů je příliš mnoho pro tento přehled." }, {
    ...privateResponse,
    status: 503,
  });
}
