import { describe, expect, it } from "vitest";
import {
  ACCOUNT_ERASURE_EXCLUSIONS,
  ACCOUNT_ERASURE_STEPS,
  isFullErasureReady,
  resolveErasureValue,
} from "./accountErasurePlan";

describe("account erasure preflight manifest", () => {
  it("has a stable explicit per-user key for every targeted table", () => {
    const ids = ACCOUNT_ERASURE_STEPS.map((step) => `${step.table}.${step.column}`);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ACCOUNT_ERASURE_STEPS.every((step) =>
      step.column === "user_id" || step.column === "owner_id" || step.column === "viewer_key"
    )).toBe(true);
    expect(ACCOUNT_ERASURE_STEPS.every((step) =>
      step.value === "uuid" || step.value === "userViewerKey"
    )).toBe(true);
  });

  it("does not cross into guest session or another user's viewer key", () => {
    const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const viewerStep = ACCOUNT_ERASURE_STEPS.find((s) => s.column === "viewer_key");
    expect(viewerStep).toBeDefined();
    expect(resolveErasureValue(viewerStep!, a)).toBe(`user:${a}`);
    expect(resolveErasureValue(viewerStep!, a)).not.toBe(`user:${b}`);
    expect(ACCOUNT_ERASURE_STEPS.some((s) => s.column === ("session_id" as string))).toBe(false);
    expect(ACCOUNT_ERASURE_STEPS.some((s) => s.table === "homepage_explanation_traces" && s.column === "viewer_key")).toBe(true);
    expect(ACCOUNT_ERASURE_STEPS.some((s) => s.table === "cart_snapshots")).toBe(false);
  });

  it("deletes watchlist alert events ahead of dedup keys", () => {
    const tables = ACCOUNT_ERASURE_STEPS.map((step) => step.table);
    expect(tables.indexOf("watchlist_alert_events")).toBeLessThan(tables.indexOf("watchlist_dedup_keys"));
    expect(tables.indexOf("watchlist_dedup_keys")).toBeLessThan(tables.indexOf("watchlist_items"));
  });

  it("does not advertise complete erasure with unresolved exclusions", () => {
    expect(ACCOUNT_ERASURE_EXCLUSIONS.length).toBeGreaterThan(0);
    expect(isFullErasureReady()).toBe(false);
  });
});
