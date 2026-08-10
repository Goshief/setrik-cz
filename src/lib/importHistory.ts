import { getSupabase } from "./supabaseClient";
import { formatSupabaseError } from "./formatSupabaseError";
import { parseImportId, type ImportId } from "./offerId";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Jedna dávka + počty řádků v raw / karanténě (pro admin / API). */
export type ImportWithCounts = {
  /** UUID z tabulky imports. */
  id: ImportId;
  created_at: string;
  source: string | null;
  meta: Record<string, unknown> | null;
  insertedRaw: number;
  insertedQuarantine: number;
};

/**
 * Poslední importy z `imports` s počty podle `import_id` v `offers_raw` a `offers_quarantine`.
 * Vyžaduje v Supabase SELECT politiky pro tyto tabulky (anon / service dle nasazení).
 */
export async function getRecentImportsWithCounts(
  limit = 15,
  supabase: SupabaseClient = getSupabase(),
): Promise<ImportWithCounts[]> {
  let imports: Record<string, unknown>[] | null = null;

  const full = await supabase
    .from("imports")
    .select("id, created_at, source, meta")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (full.error) {
    const msg = formatSupabaseError(full.error);
    const missingLegacyColumn =
      (msg.includes("source") || msg.includes("meta")) &&
      (msg.includes("does not exist") || msg.includes("42703") || msg.includes("schema cache"));
    if (missingLegacyColumn) {
      /** Schéma typu: source_type, source_url, note, batch_no (bez source/meta). */
      const slim = await supabase
        .from("imports")
        .select("id, created_at, source_type, source_url, note, batch_no")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (slim.error) {
        throw new Error(formatSupabaseError(slim.error));
      }
      imports = slim.data as Record<string, unknown>[];
    } else {
      const noMeta =
        msg.includes("meta") &&
        (msg.includes("does not exist") || msg.includes("42703") || msg.includes("schema cache"));
      if (noMeta) {
        const slim = await supabase
          .from("imports")
          .select("id, created_at, source")
          .order("created_at", { ascending: false })
          .limit(limit);
        if (slim.error) {
          throw new Error(formatSupabaseError(slim.error));
        }
        imports = slim.data as Record<string, unknown>[];
      } else {
        throw new Error(msg);
      }
    }
  } else {
    imports = full.data as Record<string, unknown>[];
  }

  const rows = imports ?? [];
  const out: ImportWithCounts[] = [];

  for (const row of rows) {
    const id = parseImportId(row.id);
    const { count: rawC, error: e1 } = await supabase
      .from("offers_raw")
      .select("*", { count: "exact", head: true })
      .eq("import_id", id);
    const { count: qC, error: e2 } = await supabase
      .from("offers_quarantine")
      .select("*", { count: "exact", head: true })
      .eq("import_id", id);

    if (e1) throw new Error(formatSupabaseError(e1));
    if (e2) throw new Error(formatSupabaseError(e2));

    const legacySource = row.source as string | null | undefined;
    const legacyMeta =
      "meta" in row && row.meta && typeof row.meta === "object"
        ? (row.meta as Record<string, unknown>)
        : null;

    const st = row.source_type as string | null | undefined;
    const su = row.source_url as string | null | undefined;
    const note = row.note as string | null | undefined;
    const batchNo = row.batch_no as number | string | null | undefined;

    /** Výběr `source_type, source_url, note` (Supabase schéma bez source/meta). */
    const fromAltSchema =
      Object.prototype.hasOwnProperty.call(row, "source_type") &&
      !Object.prototype.hasOwnProperty.call(row, "source");

    out.push({
      id,
      created_at: String(row.created_at ?? ""),
      source: fromAltSchema
        ? (su ?? st ?? null)
        : (legacySource ?? null),
      meta: fromAltSchema
        ? {
            source_type: st ?? null,
            source_url: su ?? null,
            note: note ?? null,
            batch_no: batchNo ?? null,
          }
        : legacyMeta,
      insertedRaw: rawC ?? 0,
      insertedQuarantine: qC ?? 0,
    });
  }

  return out;
}
