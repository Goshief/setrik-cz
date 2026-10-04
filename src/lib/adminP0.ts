export const LEAFLET_PUBLICATION = ["draft", "published", "archived"] as const;
export type LeafletPublication = (typeof LEAFLET_PUBLICATION)[number];

const HIDDEN_PROCESSING = new Set(["draft", "archived", "failed", "error", "rejected", "cancelled", "canceled"]);

export function leafletPublication(processingStatus: string | null | undefined): LeafletPublication {
  const status = (processingStatus ?? "").trim().toLowerCase();
  if (status === "draft") return "draft";
  if (status === "archived") return "archived";
  return "published";
}

export function processingStatusForPublication(publication: LeafletPublication): string {
  if (publication === "draft") return "draft";
  if (publication === "archived") return "archived";
  return "downloaded";
}

export function leafletIsPublic(processingStatus: string | null | undefined): boolean {
  return !HIDDEN_PROCESSING.has((processingStatus ?? "").trim().toLowerCase());
}

export type LeafletIssueInput = {
  id: string;
  title: string;
  retailerId: string;
  validTo: string;
  hasCover: boolean;
  hasPdfFile: boolean;
  processingStatus: string | null;
};

export type AdminIssue = {
  id: string;
  severity: "warning" | "block";
  kind: "expiring" | "missing-cover" | "missing-pdf" | "draft";
  label: string;
};

export function leafletIssues(leaflets: LeafletIssueInput[], today: string, horizonDays = 2): AdminIssue[] {
  const horizon = addDays(today, horizonDays);
  const issues: AdminIssue[] = [];
  for (const leaflet of leaflets) {
    const publication = leafletPublication(leaflet.processingStatus);
    if (publication === "draft") {
      issues.push({
        id: `${leaflet.id}:draft`,
        severity: "warning",
        kind: "draft",
        label: `${leaflet.retailerId}: ${leaflet.title} je koncept a na webu se neukáže.`,
      });
    }
    if (publication === "archived") continue;
    if (!leaflet.hasPdfFile) {
      issues.push({
        id: `${leaflet.id}:pdf`,
        severity: "block",
        kind: "missing-pdf",
        label: `${leaflet.retailerId}: ${leaflet.title} nemá PDF.`,
      });
    }
    if (!leaflet.hasCover) {
      issues.push({
        id: `${leaflet.id}:cover`,
        severity: "warning",
        kind: "missing-cover",
        label: `${leaflet.retailerId}: ${leaflet.title} nemá titulku.`,
      });
    }
    if (publication === "published" && leaflet.validTo >= today && leaflet.validTo <= horizon) {
      issues.push({
        id: `${leaflet.id}:expiry`,
        severity: "warning",
        kind: "expiring",
        label: `${leaflet.retailerId}: ${leaflet.title} končí ${leaflet.validTo}.`,
      });
    }
  }
  return issues;
}

export function parseOfferCorrection(input: {
  offerId: string;
  title: string;
  price: string;
  validFrom: string;
  validTo: string;
}): { ok: true; offerId: string; title: string; price: number; validFrom: string; validTo: string } | { ok: false; error: string } {
  const offerId = input.offerId.trim();
  if (!/^[A-Za-z0-9:_-]{1,80}$/.test(offerId)) return { ok: false, error: "Vyplň ID nabídky." };
  const title = input.title.replace(/\s+/g, " ").trim();
  if (title.length < 2 || title.length > 180) return { ok: false, error: "Název nabídky musí mít 2 až 180 znaků." };
  const price = Number(input.price.trim().replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(price) || price < 0 || price > 100000) return { ok: false, error: "Cena musí být číslo od 0 do 100 000." };
  const validFrom = day(input.validFrom);
  const validTo = day(input.validTo);
  if (!validFrom || !validTo || validFrom > validTo) return { ok: false, error: "Platnost nabídky je neplatná." };
  return { ok: true, offerId, title, price: Number(price.toFixed(2)), validFrom, validTo };
}

export function parseOfferExtras(input: {
  description: unknown;
  imageUrl: unknown;
}): { ok: true; description: string | null; imageUrl: string | null } | { ok: false; error: string } {
  const description = String(input.description ?? "").replace(/\s+/g, " ").trim();
  if (description.length > 280) return { ok: false, error: "Popis může mít nejvýš 280 znaků." };
  const imageUrl = String(input.imageUrl ?? "").trim();
  if (imageUrl && (imageUrl.length > 500 || !/^https?:\/\//i.test(imageUrl) || /placehold\.co\//i.test(imageUrl))) {
    return { ok: false, error: "Obrázek musí být odkaz http nebo https." };
  }
  return { ok: true, description: description || null, imageUrl: imageUrl || null };
}

function day(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, date));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== date) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function addDays(ymd: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return ymd;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
