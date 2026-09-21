import { describe, expect, it, vi } from "vitest";
import { ACCOUNT_ERASURE_STEPS } from "./accountErasurePlan";
import { runDirectAccountErasure, type ErasureOperation } from "./accountErasureRunner";

const alice = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const bob = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("direct account erasure runner (not production-routed)", () => {
  it("refuses arbitrary session IDs before executing any mutation", async () => {
    const executor = vi.fn(async (_step: ErasureOperation) => undefined);
    await expect(runDirectAccountErasure("guest-session", executor)).rejects.toThrow("Invalid");
    expect(executor).not.toHaveBeenCalled();
  });

  it("scopes every operation to the authenticated user, never the other account", async () => {
    const operations: ErasureOperation[] = [];
    const completed = await runDirectAccountErasure(alice, async (op) => {
      operations.push(op);
    });
    expect(completed).toBe(ACCOUNT_ERASURE_STEPS.length);
    expect(operations.some((op) => op.matchValue.includes(bob))).toBe(false);
    expect(operations.every((op) =>
      op.matchValue === alice || op.matchValue === `user:${alice}`
    )).toBe(true);
    expect(operations.some((op) => op.column === ("session_id" as string))).toBe(false);
  });

  it("stops on the first failed deletion and never reports a completed run", async () => {
    let calls = 0;
    const executor = vi.fn(async () => {
      calls += 1;
      if (calls === 3) throw new Error("database unavailable");
    });
    await expect(runDirectAccountErasure(alice, executor)).rejects.toThrow("database unavailable");
    expect(executor).toHaveBeenCalledTimes(3);
  });
});
