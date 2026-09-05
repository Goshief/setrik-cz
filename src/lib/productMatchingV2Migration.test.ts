import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../sql/20260905_matching_engine_v2.sql", import.meta.url),
  "utf8",
);
const prioritySql = readFileSync(
  new URL("../../sql/20260905_matching_identity_priority.sql", import.meta.url),
  "utf8",
);
const recheckSql = readFileSync(
  new URL("../../sql/20260905_matching_source_identity_recheck.sql", import.meta.url),
  "utf8",
);

describe("matching engine v2 migration", () => {
  it("adds validated GTIN/EAN and retailer identity before fuzzy matching", () => {
    expect(sql).toContain("add column if not exists ean text");
    expect(sql).toContain("add column if not exists source_external_id text");
    expect(sql).toContain("create or replace function public.is_valid_gtin");
    expect(sql.indexOf("identity_method:='ean'")).toBeLessThan(sql.indexOf("with scored as ("));
    expect(sql.indexOf("identity_method:='retailer_external_id'")).toBeLessThan(sql.indexOf("with scored as ("));
    expect(sql).toContain("identity_score:=1");
    expect(sql).toContain("identity_score:=0.995");
  });

  it("lets real source identity bypass the weaker legacy family-key prefill", () => {
    expect(prioritySql).toContain("new.ean is not null and public.is_valid_gtin(new.ean)");
    expect(prioritySql).toContain("nullif(btrim(new.source_external_id),'') is not null");
    expect(prioritySql).toContain("new.store_product_id:=null");
    expect(prioritySql.indexOf("new.store_product_id:=null")).toBeLessThan(
      prioritySql.indexOf("sp.store_product_key=new.store_id||':'||new.product_family_key"),
    );
  });

  it("rechecks an existing family mapping when a stronger identity arrives later", () => {
    expect(recheckSql).toContain("source_external_id=external_key");
    expect(recheckSql).toContain(
      "store_product_id=case when g is not null or external_key is not null then null else store_product_id end",
    );
    expect(recheckSql).toContain("return public.evaluate_offer_product_match(p_offer_id,true)");
  });

  it("uses full structured evidence including pack count", () => {
    expect(sql).toContain("0.50*public.match_token_jaccard");
    expect(sql).toContain("pn.brand_key=op.brand_key");
    expect(sql).toContain("op.quantity_value-pn.quantity_value");
    expect(sql).toContain("coalesce(o.multipack_count,1)=coalesce(p.pack_count,1)");
    expect(sql).toContain("r.pack_exact");
    expect(sql).toContain("r.score>=0.92");
    expect(sql).toContain("(r.score-second_score)>=0.12");
  });

  it("learns only exact reusable rules from accepted human review", () => {
    expect(sql).toContain("create table if not exists public.product_match_learning_rules");
    expect(sql).toContain("new.method='human_review'");
    expect(sql).toContain("new.status='accepted'");
    expect(sql).toContain("normalized_signature");
    expect(sql).toContain("'conflicted'");
    expect(sql).toContain("No fuzzy self-training");
  });

  it("preserves explicit same-store assignments instead of letting the legacy trigger overwrite them", () => {
    expect(sql).toContain("new.store_product_id is distinct from old.store_product_id");
    expect(sql).toContain("sp.store_id=new.store_id");
    expect(sql).toContain("sp.is_active=true");
    expect(sql).toContain("return new;");
  });

  it("gives importers a service-role-only identity entrypoint", () => {
    expect(sql).toContain("create or replace function public.set_offer_source_identity");
    expect(sql).toContain("invalid GTIN/EAN");
    expect(recheckSql).toContain("revoke all on function public.set_offer_source_identity(bigint,text,text) from public,anon,authenticated");
    expect(recheckSql).toContain("grant execute on function public.set_offer_source_identity(bigint,text,text) to service_role");
  });

  it("never auto-applies review or no-match outcomes", () => {
    expect(sql).toContain("if decision_status='accepted' and p_apply then");
    expect(sql).toContain("decision_status:='review'");
    expect(sql).toContain("decision_status:='no_match'");
    expect(sql).toContain("confidence_review_queue");
  });
});
