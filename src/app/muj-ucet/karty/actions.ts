"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loyaltyBarcode } from "./barcode";

export async function saveCard(_state: string, form: FormData) {
  const store = String(form.get("store") ?? "").trim();
  const code = String(form.get("code") ?? "").replace(/\s/g, "");
  const format = String(form.get("format") ?? "");
  const id = String(form.get("id") ?? "");
  if (!store || store.length > 60 || !/^\d{6,32}$/.test(code)) {
    return "Vyplň obchod a číslo karty (6 až 32 číslic).";
  }
  if (format !== "number" && !loyaltyBarcode(code, format)) {
    return "Číslo neodpovídá zvolenému typu čárového kódu.";
  }
  const client = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user?.email_confirmed_at) return "Přihlas se znovu.";
  const values = { store, code, format };
  const mutation = id
    ? client.from("loyalty_cards").update(values).eq("id", id).eq("user_id", user.id)
    : client.from("loyalty_cards").insert(values);
  const { error } = await mutation.select("id").single();
  if (error?.code === "23505") return "Tuhle kartu už máš uloženou.";
  if (error) return "Kartu se nepodařilo uložit.";
  revalidatePath("/muj-ucet/karty");
  return "Karta uložena.";
}

export async function removeCard(_state: string, form: FormData) {
  const client = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user?.email_confirmed_at) return "Přihlas se znovu.";
  const { error } = await client.from("loyalty_cards").delete()
    .eq("id", String(form.get("id") ?? "")).eq("user_id", user.id).select("id").single();
  if (error) return "Kartu se nepodařilo odebrat.";
  revalidatePath("/muj-ucet/karty");
  return "Karta odebrána.";
}
