import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function sql(path: string): string {
  return readFileSync(new URL(`../../sql/${path}`, import.meta.url), "utf8");
}

describe("canonical product image migrations", () => {
  it("creates a canonical registry with one active primary image per product", () => {
    const migration = sql("20260904_create_product_images_registry.sql");
    expect(migration).toContain("create table if not exists public.product_images");
    expect(migration).toMatch(/product_id uuid not null references public\.products\(id\)/i);
    expect(migration).toContain("product_images_one_primary_per_product_idx");
    expect(migration).toContain("sync_store_product_image_to_product_images");
    expect(migration).toMatch(/enable row level security/i);
    expect(migration).toMatch(/grant select on public\.product_images to anon, authenticated/i);
  });

  it("rejects known fake assets and exposes image truthfulness to the public loader", () => {
    const migration = sql("20260904_harden_product_image_reality.sql");
    expect(migration).toContain("image_role in ('exact','representative')");
    expect(migration).toContain("placehold.co");
    expect(migration).toContain("/test-assets/");
    expect(migration).toContain("rejected_reason','test_or_placeholder_asset'");
    expect(migration).toContain("get_primary_product_image_for_offer");
    expect(migration).toContain("returns table(image_url text, alt_text text, image_role text)");
    expect(migration).toMatch(/grant execute on function public\.get_primary_product_image_for_offer\(bigint\)/i);
  });
});
