import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../sql/20260905_normalization_engine_v2.sql", import.meta.url),
  "utf8",
);
const fixSql = readFileSync(
  new URL("../../sql/20260905_normalization_product_name_pack_fix.sql", import.meta.url),
  "utf8",
);

describe("normalization engine v2 migration", () => {
  it("parses decimal-comma single packs and Nx multipacks", () => {
    expect(sql).toContain("create or replace function public.parse_match_package");
    expect(sql).toContain("replace(t,'×','x')");
    expect(sql).toContain("'multipack_title'");
    expect(sql).toContain("'single_pack_title'");
    expect(sql).toContain("c*q");
  });

  it("separates normalized product identity from package tokens", () => {
    expect(sql).toContain("create or replace function public.normalize_match_product_name");
    expect(sql).toContain("product_key text");
    expect(sql).toContain("pet|baleni|bal|pack");
    expect(fixSql).toContain("replace(coalesce(p_text,''),'×',' x ')");
    expect(fixSql).toContain("([0-9]+) x ([0-9]+(?:\\.[0-9]+)?)");
  });

  it("stores pack count, unit quantity and total quantity in both profiles", () => {
    expect(sql).toContain("add column if not exists pack_count integer");
    expect(sql).toContain("add column if not exists unit_quantity numeric");
    expect(sql).toContain("add column if not exists total_quantity numeric");
    expect(sql).toContain("package_confidence numeric not null default 0");
    expect(sql).toContain("'20260905-v2'");
  });

  it("prefers structured source fields over title parsing", () => {
    expect(sql).toContain("'structured_product'");
    expect(sql).toContain("'structured_offer'");
    expect(sql).toContain("coalesce(o.multipack_item_qty,parsed.unit_quantity)");
    expect(sql).toContain("public.normalize_match_quantity(o.unit_base_qty,o.unit_base)");
  });

  it("refreshes when package fields change and never rewrites source data", () => {
    expect(sql).toContain("update of name,normalized_name,brand,category,subcategory,quantity_value,quantity_unit,pack_count,unit_quantity,unit_quantity_unit");
    expect(sql).toContain("multipack_count,multipack_item_qty,multipack_item_unit,multipack_total_base_qty");
    expect(sql).not.toContain("update public.offers_raw set");
    expect(sql).not.toContain("update public.products set");
  });

  it("keeps parser internals service-role only", () => {
    expect(sql).toContain("revoke all on function public.parse_match_package(text) from public,anon,authenticated");
    expect(sql).toContain("grant execute on function public.parse_match_package(text) to service_role");
  });
});
