/**
 * BOD 98 — append-only persistence inference audit událostí (jeden JSON objekt na řádek).
 * Žádný rewrite starých řádků; pouze fs.appendFileSync.
 */

import {
  validateInferenceAuditEvent,
  type InferenceAuditEvent,
} from "@/lib/bod98AiInferenceAuditTrail";

export const DEFAULT_INFERENCE_AUDIT_NDJSON_PATH = `${process.cwd()}/test-results/bod98/inference-audit-append.ndjson`;

function shouldAppendInferenceAudit(): boolean {
  if (process.env.SETRIK_ENABLE_INFERENCE_AUDIT_APPEND === "1") return true;
  if (process.env.NODE_ENV === "test") return true;
  return process.argv.some((arg) => /bod98/i.test(arg));
}

function loadNodeFileSystem(): {
  fs: typeof import("node:fs");
  path: typeof import("node:path");
} | null {
  if (typeof window !== "undefined") return null;
  try {
    const requireFn = eval("require") as NodeRequire;
    return {
      fs: requireFn("node:fs"),
      path: requireFn("node:path"),
    };
  } catch {
    return null;
  }
}

/**
 * Zápis jedné validní události na konec NDJSON logu.
 */
export function appendInferenceAuditEventNdjson(event: InferenceAuditEvent): {
  ok: boolean;
  violations?: string[];
  path: string;
} {
  if (!shouldAppendInferenceAudit()) {
    return { ok: true, path: DEFAULT_INFERENCE_AUDIT_NDJSON_PATH };
  }
  const validation = validateInferenceAuditEvent(event);
  if (!validation.ok) {
    return { ok: false, violations: validation.violations, path: DEFAULT_INFERENCE_AUDIT_NDJSON_PATH };
  }
  const node = loadNodeFileSystem();
  if (!node) {
    return { ok: false, violations: ["node_filesystem_unavailable"], path: DEFAULT_INFERENCE_AUDIT_NDJSON_PATH };
  }
  const outPath = DEFAULT_INFERENCE_AUDIT_NDJSON_PATH;
  try {
    node.fs.mkdirSync(node.path.dirname(outPath), { recursive: true });
    node.fs.appendFileSync(outPath, `${JSON.stringify(event)}\n`, "utf8");
    return { ok: true, path: outPath };
  } catch (error) {
    return {
      ok: false,
      violations: [
        `audit_append_unavailable:${error instanceof Error ? error.message : String(error)}`,
      ],
      path: outPath,
    };
  }
}
