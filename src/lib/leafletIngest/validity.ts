import type { ValidityEvidence } from "./types";

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIso(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function expandYear(raw: string | undefined, fallbackYear: number | null): number | null {
  if (!raw) return fallbackYear;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallbackYear;
  if (n >= 1000) return n;
  if (n >= 0 && n < 100) return 2000 + n;
  return fallbackYear;
}

export function parseIsoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slash = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (slash) return toIso(Number(slash[3]), Number(slash[2]), Number(slash[1]));
  const dotted = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dotted) return toIso(Number(dotted[3]), Number(dotted[2]), Number(dotted[1]));
  return null;
}

type ParsedCzech = { day: number; month: number; year: number | null };

function parseCzechToken(token: string, inheritYear: number | null): ParsedCzech | null {
  const m = token
    .trim()
    .match(/^(\d{1,2})\s*[./]\s*(\d{1,2})\.?(?:\s*[./]?\s*(\d{2,4}))?\.?$/);
  if (!m) return null;
  const day = Number.parseInt(m[1]!, 10);
  const month = Number.parseInt(m[2]!, 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const year = expandYear(m[3], inheritYear);
  return { day, month, year };
}

function extractCzechTokens(text: string): ParsedCzech[] {
  const tokens: ParsedCzech[] = [];
  // Dotted Czech dates only — URL path slashes like /11111/22222/ are not dates.
  const re = /(\d{1,2})\s*\.\s*(\d{1,2})\.?(?:\s*(\d{2,4}))?/g;
  for (const m of text.matchAll(re)) {
    const day = Number.parseInt(m[1]!, 10);
    const month = Number.parseInt(m[2]!, 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) continue;
    tokens.push({
      day,
      month,
      year: expandYear(m[3], null),
    });
  }
  return tokens;
}

function filenameYearHint(text: string): number | null {
  const match = text.match(/(\d{2})[_./-](\d{2})[_./-](\d{4})/);
  if (!match) return null;
  const year = Number.parseInt(match[3]!, 10);
  return year >= 2000 && year <= 2100 ? year : null;
}

/**
 * Parse a Czech leaflet validity phrase.
 * Requires an explicit year on at least one side or a yearHint — never fills in "this year".
 */
export function parseCzechDateRange(
  text: string,
  yearHint?: number | null,
): ValidityEvidence {
  const evidence: string[] = [];
  const compact = text.replace(/\u00a0/g, " ").trim();
  if (!compact) return { from: null, to: null, evidence };
  const hintedYear =
    (yearHint && yearHint >= 2000 && yearHint <= 2100 ? yearHint : null) ??
    filenameYearHint(compact);

  const isoPair = compact.match(
    /(\d{4}-\d{2}-\d{2})\s*(?:–|—|-|až|do)\s*(\d{4}-\d{2}-\d{2})/i,
  );
  if (isoPair) {
    const from = parseIsoDate(isoPair[1]);
    const to = parseIsoDate(isoPair[2]);
    if (from && to) {
      evidence.push(`iso-range:${from}/${to}`);
      return { from, to, evidence };
    }
  }

  const singleIso = parseIsoDate(compact);
  if (singleIso && ISO_RE.test(compact)) {
    evidence.push(`iso:${singleIso}`);
    return { from: singleIso, to: singleIso, evidence };
  }

  const untilOnly = compact.match(
    /platn[ýyáa]\s+do\s+(\d{1,2}\s*[./]\s*\d{1,2}(?:\s*[./]?\s*\d{2,4})?)/i,
  );
  if (untilOnly) {
    const parsed = parseCzechToken(untilOnly[1]!, hintedYear);
    if (parsed?.year) {
      const to = toIso(parsed.year, parsed.month, parsed.day);
      if (to) {
        evidence.push(`platny-do:${untilOnly[1]}`);
        return { from: null, to, evidence };
      }
    }
  }

  const fromOnly = compact.match(
    /platn[ýyáa]\s+od\s+(\d{1,2}\s*[./]\s*\d{1,2}(?:\s*[./]?\s*\d{2,4})?)/i,
  );
  if (fromOnly && !/\bdo\b/i.test(compact)) {
    const parsed = parseCzechToken(fromOnly[1]!, hintedYear);
    if (parsed?.year) {
      const from = toIso(parsed.year, parsed.month, parsed.day);
      if (from) {
        evidence.push(`platny-od:${fromOnly[1]}`);
        return { from, to: null, evidence };
      }
    }
  }

  const tokens = extractCzechTokens(compact);
  if (tokens.length >= 2) {
    const left = tokens[0]!;
    const right = tokens[1]!;
    const year = left.year ?? right.year ?? hintedYear;
    if (year) {
      const from = toIso(year, left.month, left.day);
      const to = toIso(right.year ?? year, right.month, right.day);
      if (from && to) {
        evidence.push(`range:${from}/${to}`);
        return { from, to, evidence };
      }
    }
  }

  const singleCzech = parseCzechToken(compact, hintedYear);
  if (singleCzech?.year) {
    const day = toIso(singleCzech.year, singleCzech.month, singleCzech.day);
    if (day) {
      evidence.push(`czech-date:${compact}`);
      return { from: day, to: null, evidence };
    }
  }

  const fileStart = compact.match(/(\d{2})[_-](\d{2})[_-](\d{4})/);
  if (fileStart) {
    const from = toIso(
      Number(fileStart[3]),
      Number(fileStart[2]),
      Number(fileStart[1]),
    );
    if (from) {
      evidence.push(`filename-start:${fileStart[0]}`);
      return { from, to: null, evidence };
    }
  }

  return { from: null, to: null, evidence };
}

export function mergeValidity(
  ...parts: Array<ValidityEvidence | null | undefined>
): ValidityEvidence {
  const evidence: string[] = [];
  let from: string | null = null;
  let to: string | null = null;
  for (const part of parts) {
    if (!part) continue;
    evidence.push(...part.evidence);
    from = from ?? part.from;
    to = to ?? part.to;
  }
  return { from, to, evidence };
}

export function isPublishableValidity(
  from: string | null,
  to: string | null,
): boolean {
  return Boolean(from && to && from <= to);
}

export function isValidOnDate(
  from: string | null,
  to: string | null,
  asOfYmd: string,
): boolean {
  return Boolean(from && to && from <= asOfYmd && to >= asOfYmd);
}

export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, n: string) =>
      String.fromCharCode(Number.parseInt(n, 10)),
    );
}
