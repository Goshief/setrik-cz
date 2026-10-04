/**
 * Publikace letáku je oddělená od zdrojového souboru obchodu.
 * Popis a platnost se dají vrátit, aniž by se přepsal PDF nebo obrázek.
 */

export const LEAFLET_PUBLICATION_STATES = [
  "draft",
  "review",
  "scheduled",
  "active",
  "archived",
] as const;

export type LeafletPublicationState = (typeof LEAFLET_PUBLICATION_STATES)[number];

export const LEAFLET_PUBLICATION_LABELS: Record<LeafletPublicationState, string> = {
  draft: "Koncept",
  review: "Ke kontrole",
  scheduled: "Naplánovaný",
  active: "Aktivní",
  archived: "Archiv",
};

const TRANSITIONS: Record<LeafletPublicationState, readonly LeafletPublicationState[]> = {
  draft: ["review", "archived"],
  review: ["draft", "scheduled", "active", "archived"],
  scheduled: ["review", "active", "archived"],
  active: ["archived"],
  archived: ["draft"],
};

export type LeafletSnapshot = {
  title: string;
  summary: string;
  locationLabel: string;
  retailerId: string;
  validFrom: string;
  validTo: string;
  publicationStatus: LeafletPublicationState;
  storagePath: string | null;
  sourceUrl: string | null;
  coverPath: string | null;
  pagePaths: string[];
  linkedOfferIds: string[];
};

export type LeafletChangeGroup = "editorial" | "source_file" | "publication" | "links";

export type LeafletChange = {
  group: LeafletChangeGroup;
  previous: Record<string, unknown>;
  next: Record<string, unknown>;
};

export function parseLeafletPublicationState(value: unknown): LeafletPublicationState | null {
  if (typeof value !== "string") return null;
  return (LEAFLET_PUBLICATION_STATES as readonly string[]).includes(value)
    ? (value as LeafletPublicationState)
    : null;
}

/** Řádek bez sloupce zůstává veřejný podle data, aby se neschovaly už zveřejněné letáky. */
export function publicationStateOrLegacy(value: unknown): LeafletPublicationState {
  return parseLeafletPublicationState(value) ?? "active";
}

export function canTransitionLeaflet(
  from: LeafletPublicationState,
  to: LeafletPublicationState,
): boolean {
  if (from === to) return true;
  return TRANSITIONS[from].includes(to);
}

export function isLeafletPubliclyVisible(input: {
  publicationStatus: unknown;
  processingStatus?: unknown;
  validFrom: string;
  validTo: string;
  today: string;
}): boolean {
  const processing = typeof input.processingStatus === "string" ? input.processingStatus : "";
  if (processing === "draft" || processing === "review" || processing === "archived") return false;
  const status = input.publicationStatus == null || input.publicationStatus === ""
    ? "active"
    : parseLeafletPublicationState(input.publicationStatus);
  if (!status || status === "draft" || status === "review" || status === "archived") return false;
  if (input.today < input.validFrom || input.today > input.validTo) return false;
  return status === "active" || status === "scheduled";
}

/** Stav, který veřejný katalog už umí schovat, i když sloupec publikace ještě není v odpovědi. */
export function processingStatusForPublication(status: LeafletPublicationState): string {
  if (status === "active" || status === "scheduled") return "downloaded";
  return status;
}

export function archiveStatusIfExpired(
  status: LeafletPublicationState,
  validTo: string,
  today: string,
): LeafletPublicationState {
  if ((status === "active" || status === "scheduled") && validTo < today) return "archived";
  return status;
}

function editorialRecord(snapshot: LeafletSnapshot): Record<string, unknown> {
  return {
    title: snapshot.title,
    summary: snapshot.summary,
    locationLabel: snapshot.locationLabel,
    retailerId: snapshot.retailerId,
    validFrom: snapshot.validFrom,
    validTo: snapshot.validTo,
  };
}

function sourceRecord(snapshot: LeafletSnapshot): Record<string, unknown> {
  return {
    storagePath: snapshot.storagePath,
    sourceUrl: snapshot.sourceUrl,
    coverPath: snapshot.coverPath,
    pagePaths: snapshot.pagePaths,
  };
}

function sameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function diffLeafletSnapshots(previous: LeafletSnapshot, next: LeafletSnapshot): LeafletChange[] {
  const changes: LeafletChange[] = [];
  const previousEditorial = editorialRecord(previous);
  const nextEditorial = editorialRecord(next);
  if (!sameJson(previousEditorial, nextEditorial)) {
    changes.push({ group: "editorial", previous: previousEditorial, next: nextEditorial });
  }
  const previousSource = sourceRecord(previous);
  const nextSource = sourceRecord(next);
  if (!sameJson(previousSource, nextSource)) {
    changes.push({ group: "source_file", previous: previousSource, next: nextSource });
  }
  if (previous.publicationStatus !== next.publicationStatus) {
    changes.push({
      group: "publication",
      previous: { publicationStatus: previous.publicationStatus },
      next: { publicationStatus: next.publicationStatus },
    });
  }
  if (!sameJson(previous.linkedOfferIds, next.linkedOfferIds)) {
    changes.push({
      group: "links",
      previous: { linkedOfferIds: previous.linkedOfferIds },
      next: { linkedOfferIds: next.linkedOfferIds },
    });
  }
  return changes;
}

const EDITORIAL_KEYS = ["title", "summary", "locationLabel", "retailerId", "validFrom", "validTo"] as const;

export function applyLeafletRestore(
  current: LeafletSnapshot,
  group: LeafletChangeGroup,
  previousPayload: Record<string, unknown>,
): { ok: true; snapshot: LeafletSnapshot } | { ok: false; error: string } {
  if (group === "source_file") {
    return {
      ok: false,
      error: "Zdrojový soubor se vrací samostatně, aby se nepomíchal s textem letáku.",
    };
  }
  if (group === "editorial") {
    const next = { ...current };
    for (const key of EDITORIAL_KEYS) {
      const value = previousPayload[key];
      if (typeof value === "string") next[key] = value;
    }
    return { ok: true, snapshot: next };
  }
  if (group === "publication") {
    const status = parseLeafletPublicationState(previousPayload.publicationStatus);
    if (!status) return { ok: false, error: "V historii chybí platný stav publikace." };
    if (!canTransitionLeaflet(current.publicationStatus, status)) {
      return { ok: false, error: "Na předchozí stav publikace se z aktuálního stavu nedá vrátit." };
    }
    return { ok: true, snapshot: { ...current, publicationStatus: status } };
  }
  if (!Array.isArray(previousPayload.linkedOfferIds)) {
    return { ok: false, error: "V historii chybí seznam propojených nabídek." };
  }
  const linkedOfferIds = previousPayload.linkedOfferIds.map((item) => String(item).trim()).filter(Boolean);
  return { ok: true, snapshot: { ...current, linkedOfferIds } };
}

export function normalizeLinkedOfferIds(value: unknown): string[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\s,;]+/)
      : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const id = String(item ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result.slice(0, 200);
}

export function leafletSnapshotFromRow(
  row: Record<string, unknown>,
  title?: string,
): LeafletSnapshot {
  const filename = typeof row.filename === "string" ? row.filename : "";
  const processing = typeof row.processing_status === "string" ? row.processing_status : "";
  const fromProcessing = processing === "draft" || processing === "review" || processing === "archived"
    ? processing
    : null;
  return {
    title: title?.trim() || filename.replace(/\.pdf$/i, "") || "Leták",
    summary: typeof row.editorial_summary === "string" ? row.editorial_summary : "",
    locationLabel: typeof row.location_label === "string" && row.location_label.trim()
      ? row.location_label.trim()
      : "Celá ČR",
    retailerId: typeof row.retailer_id === "string" ? row.retailer_id : "",
    validFrom: typeof row.valid_from === "string" ? row.valid_from.slice(0, 10) : "",
    validTo: typeof row.valid_to === "string" ? row.valid_to.slice(0, 10) : "",
    publicationStatus: parseLeafletPublicationState(row.publication_status) ?? fromProcessing ?? "active",
    storagePath: typeof row.storage_path === "string" ? row.storage_path : null,
    sourceUrl: typeof row.source_url === "string" ? row.source_url : null,
    coverPath: typeof row.cover_storage_path === "string" ? row.cover_storage_path : null,
    pagePaths: normalizePagePaths(row.page_assets),
    linkedOfferIds: normalizeLinkedOfferIds(row.linked_offer_ids),
  };
}

export function normalizePagePaths(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object" && "storagePath" in item) {
        return String((item as { storagePath?: unknown }).storagePath ?? "").trim();
      }
      return "";
    })
    .filter(Boolean)
    .slice(0, 80);
}
