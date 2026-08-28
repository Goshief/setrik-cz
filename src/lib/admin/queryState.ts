export const ADMIN_TABLE_PAGE_SIZE_DEFAULT = 25;
export const ADMIN_TABLE_PAGE_SIZE_MAX = 50;

export type AdminSortDir = "asc" | "desc";

export type AdminTableState = {
  q: string;
  sort: string;
  dir: AdminSortDir;
  page: number;
  pageSize: number;
  from: string;
  to: string;
  filters: Record<string, string>;
};

export type SavedAdminFilter = {
  id: string;
  name: string;
  params: Record<string, string>;
};

const RESERVED = new Set(["q", "sort", "dir", "page", "pageSize", "from", "to"]);

export function clampPageSize(value: number): number {
  if (!Number.isFinite(value) || value < 1) return ADMIN_TABLE_PAGE_SIZE_DEFAULT;
  return Math.min(ADMIN_TABLE_PAGE_SIZE_MAX, Math.floor(value));
}

export function parsePositiveInt(raw: string | null | undefined, fallback: number): number {
  const n = Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return n;
}

export function parseAdminTableState(
  searchParams: URLSearchParams,
  options?: { defaultSort?: string; defaultDir?: AdminSortDir },
): AdminTableState {
  const dirRaw = (searchParams.get("dir") ?? options?.defaultDir ?? "desc").toLowerCase();
  const filters: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    if (RESERVED.has(key)) return;
    const trimmed = value.trim();
    if (trimmed) filters[key] = trimmed;
  });

  return {
    q: (searchParams.get("q") ?? "").trim(),
    sort: (searchParams.get("sort") ?? options?.defaultSort ?? "id").trim() || "id",
    dir: dirRaw === "asc" ? "asc" : "desc",
    page: parsePositiveInt(searchParams.get("page"), 1),
    pageSize: clampPageSize(parsePositiveInt(searchParams.get("pageSize"), ADMIN_TABLE_PAGE_SIZE_DEFAULT)),
    from: (searchParams.get("from") ?? "").trim(),
    to: (searchParams.get("to") ?? "").trim(),
    filters,
  };
}

export function serializeAdminTableState(
  state: Partial<AdminTableState>,
  current?: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(current?.toString() ?? "");
  const next: AdminTableState = {
    q: state.q ?? params.get("q") ?? "",
    sort: state.sort ?? params.get("sort") ?? "id",
    dir: state.dir ?? (params.get("dir") === "asc" ? "asc" : "desc"),
    page: state.page ?? parsePositiveInt(params.get("page"), 1),
    pageSize: clampPageSize(
      state.pageSize ?? parsePositiveInt(params.get("pageSize"), ADMIN_TABLE_PAGE_SIZE_DEFAULT),
    ),
    from: state.from ?? params.get("from") ?? "",
    to: state.to ?? params.get("to") ?? "",
    filters: state.filters ?? {},
  };

  setOrDelete(params, "q", next.q);
  setOrDelete(params, "sort", next.sort === "id" ? "" : next.sort);
  setOrDelete(params, "dir", next.dir === "desc" ? "" : next.dir);
  setOrDelete(params, "page", next.page === 1 ? "" : String(next.page));
  setOrDelete(
    params,
    "pageSize",
    next.pageSize === ADMIN_TABLE_PAGE_SIZE_DEFAULT ? "" : String(next.pageSize),
  );
  setOrDelete(params, "from", next.from);
  setOrDelete(params, "to", next.to);

  if (state.filters) {
    for (const key of [...params.keys()]) {
      if (!RESERVED.has(key)) params.delete(key);
    }
    for (const [key, value] of Object.entries(state.filters)) {
      setOrDelete(params, key, value);
    }
  }

  return params;
}

function setOrDelete(params: URLSearchParams, key: string, value: string) {
  if (value) params.set(key, value);
  else params.delete(key);
}

/** Saved-filter ready: serialize a named snapshot of the current URL table state. */
export function createSavedAdminFilter(
  name: string,
  params: URLSearchParams,
  id = `filter-${Date.now()}`,
): SavedAdminFilter {
  const record: Record<string, string> = {};
  params.forEach((value, key) => {
    record[key] = value;
  });
  return { id, name: name.trim() || "Filtr", params: record };
}

export function applySavedAdminFilter(filter: SavedAdminFilter): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter.params)) {
    if (value) params.set(key, value);
  }
  return params;
}

export function sanitizeIlikeQuery(raw: string, maxLength = 80): string {
  return raw.replace(/[%_*,()]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

export function tableRange(state: AdminTableState): { from: number; to: number } {
  const from = (state.page - 1) * state.pageSize;
  return { from, to: from + state.pageSize - 1 };
}
