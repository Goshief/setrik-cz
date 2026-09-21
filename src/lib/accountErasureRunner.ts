import { ACCOUNT_ERASURE_STEPS, resolveErasureValue } from "./accountErasurePlan";

export type ErasureOperation = Readonly<{
  table: string;
  column: "user_id" | "owner_id" | "viewer_key";
  matchValue: string;
}>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Planning/execution seam for an isolated staging test. NOT wired to a route.
 * The caller MUST provide an explicitly authorized, transactional executor;
 * without guest ownership proof and retention decisions this is NOT full erasure.
 *
 * Fail before invoking any callback for malformed IDs. Never accept a session
 * ID or arbitrary table/column from the HTTP caller.
 */
export async function runDirectAccountErasure(
  userId: string,
  execute: (operation: ErasureOperation) => Promise<void>,
): Promise<number> {
  if (!UUID.test(userId)) throw new Error("Invalid authenticated user id");
  let completed = 0;
  for (const step of ACCOUNT_ERASURE_STEPS) {
    await execute({
      table: step.table,
      column: step.column,
      matchValue: resolveErasureValue(step, userId),
    });
    completed += 1;
  }
  return completed;
}
