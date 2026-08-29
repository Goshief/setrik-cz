"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminErrorMessage, isAdminOkPayload } from "@/lib/admin/apiError";
import {
  parseAdminTableState,
  serializeAdminTableState,
  type AdminTableState,
} from "@/lib/admin/queryState";
import { AdminEmptyState, AdminErrorState, AdminSkeleton } from "@/components/admin/ui/AdminFeedback";
import { AdminPagination, AdminTable, type AdminTableColumn } from "@/components/admin/ui/AdminTable";
import styles from "./adminUi.module.css";

type ListPayload<T> = {
  rows: T[];
  total: number | null;
  source: string;
  truncated?: boolean;
};

export function AdminRemoteTable<T extends { id: string }>({
  endpoint,
  columns,
  defaultSort,
  searchPlaceholder,
  extraFilters,
}: {
  endpoint: string;
  columns: AdminTableColumn<T>[];
  defaultSort: string;
  searchPlaceholder: string;
  extraFilters?: { id: string; label: string; options: { value: string; label: string }[] }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(
    () => parseAdminTableState(searchParams, { defaultSort }),
    [searchParams, defaultSort],
  );
  const [rows, setRows] = useState<T[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [source, setSource] = useState("");
  const [truncated, setTruncated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftQuery, setDraftQuery] = useState(state.q);
  const requestKey = searchParams.toString();
  const [resolvedKey, setResolvedKey] = useState<string | null>(null);
  const status = resolvedKey !== requestKey ? "loading" : error ? "error" : "ready";

  const replaceState = useCallback(
    (patch: Partial<AdminTableState>) => {
      const params = serializeAdminTableState(patch, searchParams);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(endpoint, "http://local.invalid");
    searchParams.forEach((value, key) => url.searchParams.set(key, value));
    const key = searchParams.toString();
    void fetch(`${endpoint}?${url.searchParams.toString()}`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(adminErrorMessage(body, "Data se nepodařilo načíst."));
        if (!isAdminOkPayload(body)) throw new Error("Neočekávaný tvar odpovědi.");
        return body.data as ListPayload<T>;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setRows(data.rows);
        setTotal(data.total);
        setSource(data.source);
        setTruncated(Boolean(data.truncated));
        setError(null);
        setResolvedKey(key);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : "Data se nepodařilo načíst.");
        setResolvedKey(key);
      });
    return () => controller.abort();
  }, [endpoint, searchParams]);

  return (
    <div>
      <form
        className={styles.toolbar}
        onSubmit={(event) => {
          event.preventDefault();
          replaceState({ q: draftQuery, page: 1 });
        }}
      >
        <input
          className={styles.search}
          type="search"
          value={draftQuery}
          placeholder={searchPlaceholder}
          onChange={(event) => setDraftQuery(event.target.value)}
          aria-label="Hledat"
        />
        {extraFilters?.map((filter) => (
          <label key={filter.id}>
            <span className="sr-only">{filter.label}</span>
            <select
              className={styles.select}
              value={state.filters[filter.id] ?? ""}
              onChange={(event) =>
                replaceState({
                  filters: { ...state.filters, [filter.id]: event.target.value },
                  page: 1,
                })
              }
            >
              <option value="">{filter.label}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button type="submit" className={styles.pageBtn}>
          Hledat
        </button>
      </form>
      {source ? <p className={styles.hint}>Zdroj: {source}{truncated ? " · výsledek je vzorek, ne úplný katalog." : ""}</p> : null}
      {status === "loading" ? <AdminSkeleton /> : null}
      {status === "error" && error ? <AdminErrorState message={error} /> : null}
      {status === "ready" ? (
        <>
          <AdminTable
            columns={columns}
            rows={rows}
            sort={state.sort}
            dir={state.dir}
            onSort={(id) =>
              replaceState({
                sort: id,
                dir: state.sort === id && state.dir === "asc" ? "desc" : "asc",
                page: 1,
              })
            }
            empty={<AdminEmptyState title="Žádné záznamy" message="Filtr nenašel žádná produkční data." />}
          />
          <AdminPagination
            page={state.page}
            pageSize={state.pageSize}
            total={total}
            onPage={(page) => replaceState({ page })}
          />
        </>
      ) : null}
      <p className={styles.hint} style={{ marginTop: 16 }}>
        <Link href="/admin">Zpět na dashboard</Link>
      </p>
    </div>
  );
}
