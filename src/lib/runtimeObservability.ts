import {
  OBSERVABILITY_DIMENSIONS,
  SETRIK_OBSERVABILITY_CONTRACT_VERSION,
} from "@/lib/observabilityContract";

export type ObservabilitySignalType = "counter" | "event" | "gauge_sample";

export type ObservabilityDimensions = Record<
  string,
  string | number | boolean | null | undefined
>;

export type ObservabilitySignalInput = {
  name: string;
  signalType: ObservabilitySignalType;
  dimensions?: ObservabilityDimensions;
  /** Pro counter/gauge — výchozí 1 */
  value?: number;
  correlationId?: string | null;
};

function scrubDimensions(dimensions: ObservabilityDimensions | undefined): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!dimensions) return out;
  for (const [key, raw] of Object.entries(dimensions)) {
    if (raw === null || raw === undefined) continue;
    if (typeof raw === "string") {
      const t = raw.trim();
      if (!t) continue;
      out[key] = t.length > 512 ? `${t.slice(0, 509)}...` : t;
      continue;
    }
    out[key] = raw;
  }
  return out;
}

/**
 * Jednotný strukturovaný signál pro log agregátory (grep `[SETRIK_OBS]`, JSON payload).
 * Nesmí obsahovat PII — jen technické id / reason classy.
 */
export function emitObservabilitySignal(input: ObservabilitySignalInput): void {
  const envelope = {
    schema: "setrik.observability_signal",
    contract_version: SETRIK_OBSERVABILITY_CONTRACT_VERSION,
    signal_type: input.signalType,
    name: input.name,
    value: input.value ?? (input.signalType === "counter" ? 1 : undefined),
    dimensions: scrubDimensions(input.dimensions),
    correlation_id: input.correlationId?.trim() || undefined,
    ts: new Date().toISOString(),
  };
  console.info(`[SETRIK_OBS] ${JSON.stringify(envelope)}`);
}

/** Krátký slug z error message pro dimenze (ne stack). */
export function observabilityErrorClass(message: string): string {
  const t = message.trim().replace(/\s+/g, "_").replace(/[^\w.\-]/g, "").slice(0, 120);
  return t || "unknown_error";
}

export { OBSERVABILITY_DIMENSIONS };
