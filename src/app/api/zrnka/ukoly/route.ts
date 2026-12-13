import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isBeansExtraTask } from "@/lib/beansDailyTasks";

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function getAccount() {
  const client = await createServerSupabaseClient();
  const { data: { user }, error } = await client.auth.getUser();
  return { client, user: error || !user?.email_confirmed_at ? null : user };
}

export async function GET() {
  try {
    const { client, user } = await getAccount();
    if (!user) return reply({ error: "Přihlas se ke svému účtu." }, 401);
    const { data, error } = await client.from("beans_daily_task_completions").select("task_key")
      .eq("user_id", user.id).eq("completed_on", new Date().toISOString().slice(0, 10));
    if (error) return reply({ error: "Stav úkolů se nepodařilo načíst." }, 503);
    return reply({ done: data.map((row) => row.task_key) });
  } catch {
    return reply({ error: "Stav úkolů se nepodařilo načíst." }, 503);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!isBeansExtraTask(body?.task)) return reply({ error: "Neznámý úkol." }, 400);
    const { client, user } = await getAccount();
    if (!user) return reply({ error: "Přihlas se ke svému účtu." }, 401);
    const { data, error } = await client.rpc("complete_beans_daily_task", { p_task: body.task });
    if (error) return reply({ error: "Zrnko se nepodařilo připsat." }, 503);
    return reply({ awarded: data === true });
  } catch {
    return reply({ error: "Zrnko se nepodařilo připsat." }, 503);
  }
}
