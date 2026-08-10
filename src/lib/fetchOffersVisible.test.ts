import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  fetchOffersForHome,
  OFFERS_VISIBLE_COLUMN_LIST,
} from "./fetchOffersVisible";

type Result = { data: Record<string, unknown>[]; error: null };

class FakeQuery {
  constructor(
    private readonly result: Result,
    private readonly calls: string[],
  ) {}

  select(value: string) { this.calls.push(`select:${value}`); return this; }
  order(value: string, options: { ascending: boolean }) {
    this.calls.push(`order:${value}:${options.ascending}`);
    return this;
  }
  limit(value: number) { this.calls.push(`limit:${value}`); return this; }
  or(value: string) { this.calls.push(`or:${value}`); return this; }
  ilike(column: string, value: string) {
    this.calls.push(`ilike:${column}:${value}`);
    return this;
  }
  eq() { return this; }
  is() { return this; }
  then(resolve: (value: Result) => unknown, reject: (reason: unknown) => unknown) {
    return Promise.resolve(this.result).then(resolve, reject);
  }
}

function fakeClient(
  visibleRows: Record<string, unknown>[],
  rawRows: Record<string, unknown>[],
  calls: string[],
): SupabaseClient {
  return {
    from(table: string) {
      calls.push(`from:${table}`);
      const rows = table === "offers_visible" ? visibleRows : rawRows;
      return new FakeQuery({ data: rows, error: null }, calls);
    },
  } as unknown as SupabaseClient;
}

function dbRow(id: string): Record<string, unknown> {
  return { id, extracted_name: "MÁSLO", normalized_name: "maslo" };
}

describe("fetchOffersForHome search query", () => {
  it("projects only the public HomeFeed fields", async () => {
    const calls: string[] = [];
    const client = fakeClient([dbRow("1")], [], calls);

    await fetchOffersForHome("", "", "", "date_desc", "", 200, client);

    expect(calls).toContain(
      `select:${OFFERS_VISIBLE_COLUMN_LIST.join(",")}`,
    );
    expect(calls).not.toContain("select:*");
  });

  it("uses a case-insensitive partial match and preserves Czech diacritics", async () => {
    const calls: string[] = [];
    const client = fakeClient([dbRow("1")], [], calls);

    await fetchOffersForHome("  MÁSLO  ", "", "", "date_desc", "", 200, client);

    expect(calls).toContain(
      'or:extracted_name.ilike."%MÁSLO%",normalized_name.ilike."%MÁSLO%"',
    );
  });

  it("uses the same normalized search expression on the raw fallback", async () => {
    const calls: string[] = [];
    const client = fakeClient([], [dbRow("2")], calls);

    const rows = await fetchOffersForHome("  máslo  ", "", "", "date_desc", "", 200, client);

    const expression =
      'or:extracted_name.ilike."%máslo%",normalized_name.ilike."%máslo%"';
    expect(calls.filter((call) => call === expression)).toHaveLength(2);
    expect(rows.map((row) => row.id)).toEqual(["2"]);
  });

  it("returns an empty result when neither source contains a match", async () => {
    const calls: string[] = [];
    const client = fakeClient([], [], calls);

    await expect(
      fetchOffersForHome("neexistuje", "", "", "date_desc", "", 200, client),
    ).resolves.toEqual([]);
  });
});
