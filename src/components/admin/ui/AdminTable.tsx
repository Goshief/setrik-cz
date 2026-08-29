import type { ReactNode } from "react";
import styles from "./adminUi.module.css";
import type { AdminSortDir } from "@/lib/admin/queryState";

export type AdminTableColumn<T> = {
  id: string;
  header: string;
  sortable?: boolean;
  render: (row: T) => ReactNode;
};

export function AdminTable<T extends { id: string }>({
  columns,
  rows,
  sort,
  dir,
  onSort,
  empty,
}: {
  columns: AdminTableColumn<T>[];
  rows: T[];
  sort?: string;
  dir?: AdminSortDir;
  onSort?: (id: string) => void;
  empty?: ReactNode;
}) {
  if (rows.length === 0) return <>{empty}</>;

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                aria-sort={
                  column.sortable && sort === column.id
                    ? dir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
              >
                {column.sortable && onSort ? (
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => onSort(column.id)}
                  >
                    {column.header}
                    {sort === column.id ? (dir === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                ) : (
                  column.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((column) => (
                <td key={column.id}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number | null;
  onPage: (page: number) => void;
}) {
  const last = total != null ? Math.max(1, Math.ceil(total / pageSize)) : page;
  return (
    <div className={styles.pagination}>
      <span>
        Strana {page}
        {total != null ? ` z ${last} · ${total.toLocaleString("cs-CZ")} záznamů` : ""}
      </span>
      <div className={styles.rowActions}>
        <button type="button" className={styles.pageBtn} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Předchozí
        </button>
        <button
          type="button"
          className={styles.pageBtn}
          disabled={total != null ? page >= last : false}
          onClick={() => onPage(page + 1)}
        >
          Další
        </button>
      </div>
    </div>
  );
}
