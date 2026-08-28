import { dateYmdInPrague } from "@/lib/pragueDate";

export type AnalyticsPreset = "today" | "yesterday" | "last_7" | "last_30" | "custom";

export type ResolvedAnalyticsRange = {
  preset: AnalyticsPreset;
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
  label: string;
  startIso: string;
  endIso: string;
  previousStartIso: string;
  previousEndIso: string;
};

const PRAGUE = "Europe/Prague";

function ymdParts(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split("-").map((part) => Number(part));
  return { y: y ?? 0, m: m ?? 1, d: d ?? 1 };
}

/** Instant of 00:00 Europe/Prague for a calendar YMD. */
export function pragueDayStartUtc(ymd: string): Date {
  const { y, m, d } = ymdParts(ymd);
  const noonUtc = Date.UTC(y, m - 1, d, 12, 0, 0);
  const asPrague = new Date(noonUtc);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PRAGUE,
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
  }).formatToParts(asPrague);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "12");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return new Date(noonUtc - ((hour - 12) * 60 + minute) * 60_000);
}

function addDaysYmd(ymd: string, days: number): string {
  const { y, m, d } = ymdParts(ymd);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function isYmd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function resolveAnalyticsRange(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
  now?: Date;
}): ResolvedAnalyticsRange {
  const now = input.now ?? new Date();
  const today = dateYmdInPrague(now);
  const presetRaw = (input.preset ?? "").trim() as AnalyticsPreset | "";
  const from = (input.from ?? "").trim();
  const to = (input.to ?? "").trim();

  let preset: AnalyticsPreset = "last_7";
  let startYmd = addDaysYmd(today, -6);
  let endExclusiveYmd = addDaysYmd(today, 1);

  if (presetRaw === "today") {
    preset = "today";
    startYmd = today;
    endExclusiveYmd = addDaysYmd(today, 1);
  } else if (presetRaw === "yesterday") {
    preset = "yesterday";
    startYmd = addDaysYmd(today, -1);
    endExclusiveYmd = today;
  } else if (presetRaw === "last_30") {
    preset = "last_30";
    startYmd = addDaysYmd(today, -29);
    endExclusiveYmd = addDaysYmd(today, 1);
  } else if (presetRaw === "custom" || (isYmd(from) && isYmd(to))) {
    preset = "custom";
    const start = isYmd(from) ? from : addDaysYmd(today, -6);
    const endInclusive = isYmd(to) ? to : today;
    if (start <= endInclusive) {
      startYmd = start;
      endExclusiveYmd = addDaysYmd(endInclusive, 1);
    } else {
      startYmd = endInclusive;
      endExclusiveYmd = addDaysYmd(start, 1);
    }
  } else if (presetRaw === "last_7" || !presetRaw) {
    preset = "last_7";
  }

  const start = pragueDayStartUtc(startYmd);
  const end = pragueDayStartUtc(endExclusiveYmd);
  const durationMs = Math.max(end.getTime() - start.getTime(), 24 * 60 * 60 * 1000);
  const previousEnd = start;
  const previousStart = new Date(previousEnd.getTime() - durationMs);

  const labels: Record<AnalyticsPreset, string> = {
    today: "Dnes",
    yesterday: "Včera",
    last_7: "Posledních 7 dní",
    last_30: "Posledních 30 dní",
    custom: `${startYmd} – ${addDaysYmd(endExclusiveYmd, -1)}`,
  };

  return {
    preset,
    start,
    end,
    previousStart,
    previousEnd,
    label: labels[preset],
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    previousStartIso: previousStart.toISOString(),
    previousEndIso: previousEnd.toISOString(),
  };
}

export function parsePresetParam(value: string | null | undefined): AnalyticsPreset {
  if (value === "today" || value === "yesterday" || value === "last_7" || value === "last_30" || value === "custom") {
    return value;
  }
  return "last_7";
}
