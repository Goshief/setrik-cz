"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ADMIN_NAV_GROUPS,
  breadcrumbsForAdminPath,
  findAdminNavItem,
  isAdminNavItemActive,
  placeholderCopy,
  type AdminNavGroup,
} from "@/lib/admin/nav";
import { adminErrorMessage, isAdminOkPayload } from "@/lib/admin/apiError";
import type { AdminCommandHit } from "@/lib/admin/commandTypes";
import { AdminEmptyState } from "@/components/admin/ui/AdminFeedback";
import styles from "./AdminShell.module.css";

type Toast = { id: number; message: string; tone: "info" | "error" };

const ToastContext = createContext<(message: string, tone?: Toast["tone"]) => void>(() => undefined);

export function useAdminToast() {
  return useContext(ToastContext);
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/admin";
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [commandOpen, setCommandOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("setrik-admin-nav-groups");
      if (raw) setOpenGroups(JSON.parse(raw) as Record<string, boolean>);
      const collapsedRaw = window.localStorage.getItem("setrik-admin-nav-collapsed");
      if (collapsedRaw === "1") setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (event.key === "Escape") {
        setCommandOpen(false);
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pushToast = useCallback((message: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-4), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const toggleGroup = useCallback((id: string) => {
    setOpenGroups((current) => {
      const next = { ...current, [id]: !(current[id] ?? true) };
      try {
        window.localStorage.setItem("setrik-admin-nav-groups", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const item = findAdminNavItem(pathname, search);
  const crumbs = breadcrumbsForAdminPath(pathname, search);

  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return <>{children}</>;
  }

  return (
    <ToastContext.Provider value={pushToast}>
      <div className={collapsed ? `${styles.shell} ${styles.shellCollapsed}` : styles.shell}>
        {mobileOpen ? (
          <button type="button" className={styles.overlay} aria-label="Zavřít menu" onClick={() => setMobileOpen(false)} />
        ) : null}
        <AdminSidebar
          pathname={pathname}
          search={search}
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          openGroups={openGroups}
          onToggleGroup={toggleGroup}
          onCollapse={() => {
            setCollapsed((value) => {
              const next = !value;
              try {
                window.localStorage.setItem("setrik-admin-nav-collapsed", next ? "1" : "0");
              } catch {
                /* ignore */
              }
              return next;
            });
          }}
        />
        <div className={styles.main}>
          <header className={styles.topbar}>
            <div>
              <button type="button" className={styles.menuBtn} onClick={() => setMobileOpen(true)}>
                Menu
              </button>
              <ol className={styles.crumbs} aria-label="Drobečková navigace">
                {crumbs.map((crumb, index) => (
                  <li key={`${crumb.href}-${index}`}>
                    {index === crumbs.length - 1 ? (
                      <span>{crumb.label}</span>
                    ) : (
                      <Link href={crumb.href}>{crumb.label}</Link>
                    )}
                  </li>
                ))}
              </ol>
              <div className={styles.titleRow}>
                <h1>{item?.label ?? "Administrace"}</h1>
              </div>
            </div>
            <div className={styles.actions}>
              <button type="button" className={styles.searchBtn} onClick={() => setCommandOpen(true)}>
                Hledat
                <kbd>⌘K</kbd>
              </button>
              <Link className={styles.searchBtn} href="/">
                Veřejný web
              </Link>
            </div>
          </header>
          <div className={styles.content}>{children}</div>
        </div>
        {commandOpen ? <AdminCommandPalette onClose={() => setCommandOpen(false)} /> : null}
        <div className={styles.toastRoot} aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={toast.tone === "error" ? `${styles.toast} ${styles.toastError}` : styles.toast}>
              {toast.message}
            </div>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function AdminSidebar({
  pathname,
  search,
  collapsed,
  mobileOpen,
  openGroups,
  onToggleGroup,
  onCollapse,
}: {
  pathname: string;
  search: string;
  collapsed: boolean;
  mobileOpen: boolean;
  openGroups: Record<string, boolean>;
  onToggleGroup: (id: string) => void;
  onCollapse: () => void;
}) {
  return (
    <aside className={mobileOpen ? `${styles.sidebar} ${styles.sidebarOpen}` : styles.sidebar}>
      <Link href="/admin" className={styles.brand}>
        <span className={styles.brandMark}>Š</span>
        {collapsed ? null : (
          <span className={styles.brandMeta}>
            <strong>Šetřík</strong>
            <small>Administrace</small>
          </span>
        )}
      </Link>
      <nav className={styles.navScroll} aria-label="Administrace">
        {ADMIN_NAV_GROUPS.map((group) => (
          <NavGroup
            key={group.id}
            group={group}
            pathname={pathname}
            search={search}
            collapsed={collapsed}
            open={openGroups[group.id] ?? true}
            onToggle={() => onToggleGroup(group.id)}
          />
        ))}
      </nav>
      <button type="button" className={`${styles.iconBtn} ${styles.collapseBtn}`} onClick={onCollapse}>
        {collapsed ? "»" : "« Sbalit"}
      </button>
    </aside>
  );
}

function NavGroup({
  group,
  pathname,
  search,
  collapsed,
  open,
  onToggle,
}: {
  group: AdminNavGroup;
  pathname: string;
  search: string;
  collapsed: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div>
      <button type="button" className={styles.groupBtn} aria-expanded={open} onClick={onToggle}>
        <span>{collapsed ? group.label.slice(0, 2) : group.label}</span>
        {collapsed ? null : <span aria-hidden="true">{open ? "▾" : "▸"}</span>}
      </button>
      {open || collapsed ? (
        <div>
          {group.items.map((item) => {
            const active = isAdminNavItemActive(pathname, search, item);
            const statusClass =
              item.status === "live" || item.status === "existing" ? styles.statusLive : styles.statusDot;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? `${styles.navLink} ${styles.navActive}` : styles.navLink}
                title={item.label}
              >
                <span>{collapsed ? item.label.slice(0, 1) : item.label}</span>
                {collapsed ? null : (
                  <span
                    className={`${styles.statusDot} ${statusClass}`}
                    title={item.status}
                  />
                )}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function AdminCommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<AdminCommandHit[]>([]);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      void fetch(`/api/admin/command-search?q=${encodeURIComponent(query)}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          const body = await response.json().catch(() => null);
          if (!response.ok) throw new Error(adminErrorMessage(body, "Hledání selhalo."));
          if (!isAdminOkPayload(body)) return [];
          return (body.data as { hits?: AdminCommandHit[] }).hits ?? [];
        })
        .then((next) => {
          setHits(next);
          setSelected(0);
          setLoading(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 160);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  function go(index: number) {
    const hit = hits[index];
    if (!hit) return;
    onClose();
    router.push(hit.href);
  }

  return (
    <div className={styles.commandRoot} onClick={onClose}>
      <div
        className={styles.commandPanel}
        role="dialog"
        aria-modal="true"
        aria-label="Příkazová paleta"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setSelected((value) => Math.min(hits.length - 1, value + 1));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setSelected((value) => Math.max(0, value - 1));
          }
          if (event.key === "Enter") {
            event.preventDefault();
            go(selected);
          }
        }}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Hledat stránky, nabídky, obchody, textové klíče…"
          aria-autocomplete="list"
        />
        <div className={styles.commandList} role="listbox">
          {hits.length === 0 ? (
            <div className={styles.commandEmpty}>
              {loading ? "Hledám…" : query.trim() ? "Nic se nenašlo v připojených zdrojích." : "Začněte psát. Uživatelé, chyby a alerty zatím nejsou napojené."}
            </div>
          ) : (
            hits.map((hit, index) => (
              <button
                key={hit.id}
                type="button"
                role="option"
                aria-selected={index === selected}
                className={styles.commandItem}
                onMouseEnter={() => setSelected(index)}
                onClick={() => go(index)}
              >
                <span>
                  <strong>{hit.title}</strong>
                  <br />
                  <small>{hit.subtitle}</small>
                </span>
                <small>{hit.type}</small>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminPlaceholderView({
  pathname,
  search = "",
}: {
  pathname: string;
  search?: string;
}) {
  const item = findAdminNavItem(pathname, search);
  const copy = placeholderCopy(item?.status === "not_configured" ? "not_configured" : "later_phase");
  return (
    <AdminEmptyState
      title={copy.title}
      message={item?.note ?? copy.body}
      hint={item ? `Modul: ${item.group} / ${item.label}` : undefined}
    />
  );
}
