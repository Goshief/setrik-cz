import { formatDateCs } from "@/lib/formatDateCs";

export type PublicOfferValidityInput = {
  validFrom?: string | null;
  validTo?: string | null;
};

export type PublicOfferValidityLabels = {
  validFromLabel: string | null;
  validUntilLabel: string | null;
  validityLabel: string | null;
  validityRangeInvalid: boolean;
};

function parseCsDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const csMatch = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(trimmed);
  if (csMatch) {
    const day = Number(csMatch[1]);
    const month = Number(csMatch[2]);
    const year = Number(csMatch[3]);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = parseCsDate(trimmed);
  if (!parsed) return trimmed;
  return formatDateCs(parsed.toISOString().slice(0, 10));
}

export function buildPublicOfferValidityLabels(
  input: PublicOfferValidityInput,
): PublicOfferValidityLabels {
  const validFromLabel = formatDateLabel(input.validFrom);
  const validUntilLabel = formatDateLabel(input.validTo);

  const fromDate = parseCsDate(input.validFrom ?? null);
  const toDate = parseCsDate(input.validTo ?? null);
  const validityRangeInvalid =
    fromDate != null && toDate != null && fromDate.getTime() > toDate.getTime();

  if (validityRangeInvalid) {
    return {
      validFromLabel,
      validUntilLabel,
      validityLabel: "Platnost dle letáku",
      validityRangeInvalid: true,
    };
  }

  const validityLabel =
    validFromLabel && validUntilLabel
      ? `Platí od ${validFromLabel} do ${validUntilLabel}`
      : validUntilLabel
        ? `Platí do ${validUntilLabel}`
        : validFromLabel
          ? `Platí od ${validFromLabel}`
          : null;

  return {
    validFromLabel,
    validUntilLabel,
    validityLabel,
    validityRangeInvalid: false,
  };
}
