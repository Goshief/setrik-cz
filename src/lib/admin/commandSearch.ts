import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { searchAdminNav, type AdminNavItem } from "@/lib/admin/nav";
import { sanitizeIlikeQuery } from "@/lib/admin/queryState";
import { timedAdminQuery } from "@/lib/admin/timedQuery";
import { CONTENT_DEFINITIONS } from "@/lib/contentRegistry";
import type { AdminCommandHit } from "@/lib/admin/commandTypes";

export type { AdminCommandHit } from "@/lib/admin/commandTypes";

const ENTITY_LIMIT = 8;

export async function searchAdminCommand(query: string): Promise<AdminCommandHit[]> {
  const q = query.trim();
  const routes = searchAdminNav(q, 8).map(routeHit);
  if (q.length < 2) return routes;

  const needle = q.toLowerCase();
  const content = CONTENT_DEFINITIONS.filter((item) => {
    const hay = `${item.key} ${item.defaultValue}`.toLowerCase();
    return hay.includes(needle);
  })
    .slice(0, ENTITY_LIMIT)
    .map((item) => ({
      id: `content:${item.key}`,
      type: "content" as const,
      title: item.key,
      subtitle: "content_entries",
      href: `/admin/content?sekce=obsah&key=${encodeURIComponent(item.key)}`,
    }));

  const [offers, stores, categories] = await Promise.all([
    searchOffers(q),
    searchStores(q),
    searchCategories(q),
  ]);

  return [...routes, ...content, ...offers, ...stores, ...categories].slice(0, 24);
}

function routeHit(item: AdminNavItem): AdminCommandHit {
  return {
    id: `route:${item.href}`,
    type: "route",
    title: item.label,
    subtitle: item.group,
    href: item.href,
  };
}

async function searchOffers(query: string): Promise<AdminCommandHit[]> {
  const q = sanitizeIlikeQuery(query);
  if (!q) return [];
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await timedAdminQuery("admin.command.offers_visible", async () =>
      await supabase
        .from("offers_visible")
        .select("id, extracted_name, store_id, category")
        .or(`extracted_name.ilike.%${q}%,normalized_name.ilike.%${q}%`)
        .limit(ENTITY_LIMIT),
    );
    if (error) return [];
    return (data ?? []).map((row) => ({
      id: `offer:${row.id}`,
      type: "offer" as const,
      title: String(row.extracted_name || `Nabídka ${row.id}`),
      subtitle: [row.store_id, row.category].filter(Boolean).join(" · ") || "offers_visible",
      href: `/admin/data/offers?q=${encodeURIComponent(String(row.id))}`,
    }));
  } catch {
    return [];
  }
}

async function searchStores(query: string): Promise<AdminCommandHit[]> {
  const q = sanitizeIlikeQuery(query);
  if (!q) return [];
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await timedAdminQuery("admin.command.store_branches", async () =>
      await supabase
        .from("store_branches")
        .select("id, retailer_id, branch_name, city")
        .or(`branch_name.ilike.%${q}%,city.ilike.%${q}%,retailer_id.ilike.%${q}%`)
        .limit(ENTITY_LIMIT),
    );
    if (error) return [];
    return (data ?? []).map((row) => ({
      id: `store:${row.id}`,
      type: "store" as const,
      title: String(row.branch_name || row.retailer_id || `Pobočka ${row.id}`),
      subtitle: [row.retailer_id, row.city].filter(Boolean).join(" · ") || "store_branches",
      href: `/admin/data/stores?q=${encodeURIComponent(q)}`,
    }));
  } catch {
    return [];
  }
}

async function searchCategories(query: string): Promise<AdminCommandHit[]> {
  const q = sanitizeIlikeQuery(query);
  if (!q) return [];
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await timedAdminQuery("admin.command.categories", async () =>
      await supabase
        .from("offers_visible")
        .select("category")
        .ilike("category", `%${q}%`)
        .not("category", "is", null)
        .limit(40),
    );
    if (error) return [];
    const unique = [...new Set((data ?? []).map((row) => String(row.category ?? "").trim()).filter(Boolean))];
    return unique.slice(0, ENTITY_LIMIT).map((category) => ({
      id: `category:${category}`,
      type: "category" as const,
      title: category,
      subtitle: "offers_visible.category",
      href: `/admin/data/categories?q=${encodeURIComponent(category)}`,
    }));
  } catch {
    return [];
  }
}
