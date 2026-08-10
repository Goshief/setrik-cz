import { createHash } from "node:crypto";

export type IdempotentOutcome = "applied" | "already_applied" | "conflict" | "noop";

export type IdempotentWriteResult<T> = {
  outcome: IdempotentOutcome;
  idempotencyKey: string;
  resource: T;
  sideEffectSuppressed: boolean;
};

export type IdempotentAuditEntry = {
  operation: string;
  idempotencyKey: string;
  outcome: IdempotentOutcome;
  sideEffect: "emitted" | "suppressed" | "none";
};

export const WRITE_FLOW_IDENTITY_REGISTRY = {
  watchlist_add_remove: {
    identity: "user_id + product_key / dedup_key",
    guard: "unique user_watchlist(user_id, product_key), watchlist_dedup_keys.dedup_key",
  },
  planner_save_update: {
    identity: "planner:compute hash(cart_id, normalized cart items, options)",
    guard: "shopping_plans.operation_key + plan_items(plan_id, cart_item_id)",
  },
  import_ingest: {
    identity: "import:batch hash(source, meta, products)",
    guard: "imports.import_batch_key and offers_raw import identity",
  },
  admin_publish: {
    identity: "admin:editorial hash(entityKey, action, payload, actor)",
    guard: "product_editorial_audit.idempotency_key with noop/applied outcome",
  },
  export_job: {
    identity: "cart export snapshot_id + revision or explicit job key",
    guard: "cart_export_builds(snapshot_id, snapshot_revision)",
  },
  runtime_events: {
    identity: "runtime-event hash(viewer, offer, type, source, position)",
    guard: "editorial_runtime_events.idempotency_key and promo_badge_events.idempotency_key",
  },
  sponsored_publish: {
    identity: "admin editorial sponsored payload key",
    guard: "same admin_publish override idempotency path",
  },
  queue_enqueue: {
    identity: "job type + resource key + requested payload hash",
    guard: "idempotent_write_audit(operation, idempotency_key)",
  },
} as const;

export function stableStringify(value: unknown): string {
  if (value == null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([left], [right]) => left.localeCompare(right));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(",")}}`;
}

export function stableWriteHash(value: unknown): string {
  return createHash("sha256").update(stableStringify(value)).digest("hex").slice(0, 32);
}

export function buildIdempotencyKey(operation: string, identity: unknown): string {
  return `${operation}:${stableWriteHash(identity)}`;
}

export class InMemoryIdempotencyLedger<T> {
  private readonly resources = new Map<string, T>();
  private readonly sideEffects = new Set<string>();
  readonly audit: IdempotentAuditEntry[] = [];

  apply(params: {
    operation: string;
    idempotencyKey: string;
    create: () => T;
    equals?: (existing: T) => boolean;
    sideEffectKey?: string;
  }): IdempotentWriteResult<T> {
    const existing = this.resources.get(params.idempotencyKey);
    if (existing) {
      const conflict = params.equals ? !params.equals(existing) : false;
      const outcome: IdempotentOutcome = conflict ? "conflict" : "already_applied";
      this.audit.push({
        operation: params.operation,
        idempotencyKey: params.idempotencyKey,
        outcome,
        sideEffect: "suppressed",
      });
      return {
        outcome,
        idempotencyKey: params.idempotencyKey,
        resource: existing,
        sideEffectSuppressed: true,
      };
    }

    const resource = params.create();
    this.resources.set(params.idempotencyKey, resource);
    const sideEffectKey = params.sideEffectKey ?? params.idempotencyKey;
    const suppress = this.sideEffects.has(sideEffectKey);
    this.sideEffects.add(sideEffectKey);
    this.audit.push({
      operation: params.operation,
      idempotencyKey: params.idempotencyKey,
      outcome: "applied",
      sideEffect: suppress ? "suppressed" : "emitted",
    });
    return {
      outcome: "applied",
      idempotencyKey: params.idempotencyKey,
      resource,
      sideEffectSuppressed: suppress,
    };
  }
}

export function dedupeByIdempotencyKey<T>(
  items: T[],
  keyFor: (item: T) => string,
): { accepted: T[]; duplicateKeys: string[] } {
  const seen = new Set<string>();
  const accepted: T[] = [];
  const duplicateKeys: string[] = [];
  for (const item of items) {
    const key = keyFor(item);
    if (seen.has(key)) {
      duplicateKeys.push(key);
      continue;
    }
    seen.add(key);
    accepted.push(item);
  }
  return { accepted, duplicateKeys };
}
