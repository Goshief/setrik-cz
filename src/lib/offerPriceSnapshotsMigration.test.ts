import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../sql/025_offer_price_snapshots.sql", import.meta.url),
  "utf8",
);

describe("offer price snapshots migration contract", () => {
  it("uses the documented hybrid identifier types", () => {
    expect(sql).toMatch(
      /offers_raw_id\s+bigint\s+not null\s+references public\.offers_raw\s*\(id\)/i,
    );
    expect(sql).toMatch(
      /import_id\s+uuid\s+null\s+references public\.imports\s*\(id\)/i,
    );
    expect(sql).not.toMatch(/import_id\s+bigint/i);
  });

  it("deduplicates one snapshot revision for one raw offer", () => {
    expect(sql).toMatch(
      /snapshot_revision\s+integer\s+not null\s+check\s*\(snapshot_revision\s*>\s*0\)/i,
    );
    expect(sql).toMatch(
      /constraint offer_price_snapshots_offers_raw_id_snapshot_revision_key\s+unique\s*\(offers_raw_id,\s*snapshot_revision\)/i,
    );
    expect(sql).toMatch(
      /on conflict\s*\(offers_raw_id,\s*snapshot_revision\)\s+do nothing/gi,
    );
    expect(sql).toMatch(
      /select max\(s\.snapshot_revision\)[\s\S]*?where s\.offers_raw_id = new\.id/i,
    );
  });

  it("records inserts and actual price_total changes only", () => {
    expect(sql).toMatch(
      /tg_op\s*=\s*'INSERT'\s+or\s+new\.price_total\s+is distinct from\s+old\.price_total/i,
    );
    expect(sql).toMatch(
      /after update of price_total on public\.offers_raw[\s\S]*?when\s*\(old\.price_total is distinct from new\.price_total\)/i,
    );
    expect(sql).not.toMatch(/after update on public\.offers_raw/i);
  });
});
