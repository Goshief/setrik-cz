export type AdminNavStatus = "live" | "existing" | "not_configured" | "later_phase";

export type AdminNavItem = {
  href: string;
  label: string;
  group: string;
  status: AdminNavStatus;
  /** Shown on placeholder pages; never used as a fake KPI. */
  note?: string;
  keywords?: string[];
};

export type AdminNavGroup = {
  id: string;
  label: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", group: "Overview", status: "live", keywords: ["prehled", "overview"] },
      {
        href: "/admin/live",
        label: "Live",
        group: "Overview",
        status: "later_phase",
        note: "Realtime visitor presence is not collected yet.",
      },
      {
        href: "/admin/alerts",
        label: "Alerts",
        group: "Overview",
        status: "later_phase",
        note: "Alerting rules are not configured yet.",
      },
    ],
  },
  {
    id: "analytics",
    label: "Analytics",
    items: [
      { href: "/admin/analytics/traffic", label: "Traffic", group: "Analytics", status: "later_phase" },
      { href: "/admin/analytics/events", label: "Events", group: "Analytics", status: "later_phase" },
      { href: "/admin/analytics/funnels", label: "Funnels", group: "Analytics", status: "later_phase" },
      { href: "/admin/analytics/journeys", label: "Journeys", group: "Analytics", status: "later_phase" },
      { href: "/admin/analytics/search", label: "Search", group: "Analytics", status: "later_phase" },
      { href: "/admin/analytics/retention", label: "Retention", group: "Analytics", status: "later_phase" },
      { href: "/admin/analytics/cohorts", label: "Cohorts", group: "Analytics", status: "later_phase" },
      { href: "/admin/analytics/reports", label: "Reports", group: "Analytics", status: "later_phase" },
    ],
  },
  {
    id: "data",
    label: "Data",
    items: [
      { href: "/admin/data/products", label: "Products", group: "Data", status: "live", keywords: ["produkty"] },
      { href: "/admin/data/offers", label: "Offers", group: "Data", status: "live", keywords: ["nabidky"] },
      {
        href: "/admin/data/prices",
        label: "Prices",
        group: "Data",
        status: "later_phase",
        note: "Dedicated price explorer is not in this phase. Use Offers and existing price-history APIs.",
      },
      { href: "/admin/data/stores", label: "Stores", group: "Data", status: "live", keywords: ["obchody", "pobocky"] },
      { href: "/admin/data/categories", label: "Categories", group: "Data", status: "live", keywords: ["kategorie"] },
      { href: "/admin/qa", label: "Data Quality", group: "Data", status: "existing", keywords: ["qa", "kvalita"] },
    ],
  },
  {
    id: "content",
    label: "Content",
    items: [
      { href: "/admin/content", label: "All Texts", group: "Content", status: "existing", keywords: ["cms", "texty"] },
      {
        href: "/admin/content?sekce=homepage",
        label: "Homepage",
        group: "Content",
        status: "existing",
      },
      { href: "/admin/content?sekce=obsah", label: "Pages", group: "Content", status: "existing" },
      { href: "/admin/content?sekce=menu", label: "Navigation", group: "Content", status: "existing" },
      {
        href: "/admin/content/banners",
        label: "Banners",
        group: "Content",
        status: "later_phase",
      },
      { href: "/admin/images", label: "Media", group: "Content", status: "existing", keywords: ["obrazky"] },
      { href: "/admin/content/notifications", label: "Notifications", group: "Content", status: "later_phase" },
      { href: "/admin/content/email-templates", label: "Email Templates", group: "Content", status: "later_phase" },
    ],
  },
  {
    id: "growth",
    label: "Growth",
    items: [
      { href: "/admin/content?sekce=seo", label: "SEO", group: "Growth", status: "existing" },
      { href: "/admin/growth/search-console", label: "Search Console", group: "Growth", status: "not_configured" },
      { href: "/admin/growth/landing-pages", label: "Landing Pages", group: "Growth", status: "later_phase" },
      { href: "/admin/growth/marketing", label: "Marketing", group: "Growth", status: "later_phase" },
      { href: "/admin/growth/campaigns", label: "Campaigns", group: "Growth", status: "later_phase" },
      { href: "/admin/growth/attribution", label: "Attribution", group: "Growth", status: "later_phase" },
      { href: "/admin/growth/experiments", label: "Experiments", group: "Growth", status: "later_phase" },
    ],
  },
  {
    id: "users",
    label: "Users",
    items: [
      { href: "/admin/users/users", label: "Users", group: "Users", status: "later_phase" },
      { href: "/admin/users/segments", label: "Segments", group: "Users", status: "later_phase" },
      { href: "/admin/users/support", label: "Support", group: "Users", status: "later_phase" },
      { href: "/admin/users/privacy-requests", label: "Privacy Requests", group: "Users", status: "later_phase" },
    ],
  },
  {
    id: "operations",
    label: "Operations",
    items: [
      {
        href: "/admin/operations/leaflets",
        label: "Leaflets",
        group: "Operations",
        status: "later_phase",
        note: "Leaflet ingest stays in leaflet-review-app. See docs/leaflet-admin-integration.md.",
      },
      { href: "/admin/last-import", label: "Imports", group: "Operations", status: "existing", keywords: ["importy"] },
      { href: "/admin/review", label: "Review", group: "Operations", status: "existing" },
      { href: "/admin/quarantine", label: "Quarantine", group: "Operations", status: "existing", keywords: ["karantena"] },
      { href: "/admin/operations/jobs", label: "Jobs", group: "Operations", status: "later_phase" },
      { href: "/admin/operations/data-sources", label: "Data Sources", group: "Operations", status: "later_phase" },
    ],
  },
  {
    id: "engineering",
    label: "Engineering",
    items: [
      { href: "/admin/engineering/system-health", label: "System Health", group: "Engineering", status: "live" },
      { href: "/admin/engineering/errors", label: "Errors", group: "Engineering", status: "not_configured" },
      { href: "/admin/engineering/performance", label: "Performance", group: "Engineering", status: "not_configured" },
      { href: "/admin/engineering/deployments", label: "Deployments", group: "Engineering", status: "not_configured" },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      { href: "/admin/administration/admin-users", label: "Admin Users", group: "Administration", status: "live" },
      { href: "/admin/administration/roles", label: "Roles", group: "Administration", status: "later_phase" },
      { href: "/admin/administration/permissions", label: "Permissions", group: "Administration", status: "later_phase" },
      { href: "/admin/administration/feature-flags", label: "Feature Flags", group: "Administration", status: "later_phase" },
      { href: "/admin/administration/audit-log", label: "Audit Log", group: "Administration", status: "live" },
      { href: "/admin/content?sekce=nastaveni", label: "Settings", group: "Administration", status: "existing" },
    ],
  },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

export function adminPathname(href: string): string {
  const q = href.indexOf("?");
  return q === -1 ? href : href.slice(0, q);
}

export function isAdminNavItemActive(pathname: string, search: string, item: AdminNavItem): boolean {
  const itemPath = adminPathname(item.href);
  if (item.href.includes("?")) {
    const itemQuery = item.href.slice(item.href.indexOf("?") + 1);
    const want = new URLSearchParams(itemQuery);
    const have = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    if (pathname !== itemPath) return false;
    for (const [key, value] of want.entries()) {
      if (have.get(key) !== value) return false;
    }
    return true;
  }
  if (itemPath === "/admin") return pathname === "/admin";
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

export function findAdminNavItem(pathname: string, search = ""): AdminNavItem | null {
  const scored = ADMIN_NAV_ITEMS.map((item) => {
    const active = isAdminNavItemActive(pathname, search, item);
    const exact = adminPathname(item.href) === pathname && (!item.href.includes("?") || isAdminNavItemActive(pathname, search, item));
    return { item, active, exact };
  }).filter((row) => row.active);
  const exact = scored.find((row) => row.exact);
  return exact?.item ?? scored[0]?.item ?? null;
}

export function breadcrumbsForAdminPath(pathname: string, search = ""): { href: string; label: string }[] {
  const crumbs: { href: string; label: string }[] = [{ href: "/admin", label: "Admin" }];
  const item = findAdminNavItem(pathname, search);
  if (!item || item.href === "/admin") return crumbs;
  crumbs.push({ href: `/admin#${item.group.toLowerCase()}`, label: item.group });
  crumbs.push({ href: item.href, label: item.label });
  return crumbs;
}

export function searchAdminNav(query: string, limit = 8): AdminNavItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return ADMIN_NAV_ITEMS.filter((item) => item.status === "live" || item.status === "existing").slice(0, limit);
  return ADMIN_NAV_ITEMS.filter((item) => {
    const hay = [item.label, item.group, item.href, ...(item.keywords ?? [])].join(" ").toLowerCase();
    return hay.includes(needle);
  }).slice(0, limit);
}

export function placeholderCopy(status: AdminNavStatus): { title: string; body: string } {
  if (status === "not_configured") {
    return {
      title: "Not configured",
      body: "This module has no production backend yet. No placeholder metrics are shown.",
    };
  }
  return {
    title: "Coming in a later implementation phase",
    body: "This section is reserved in the administration IA. Existing public and editorial behaviour is unchanged.",
  };
}
