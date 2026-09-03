import { safeNextPath } from "@/lib/authRedirect";

export function isAdminPagePath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function shouldBounceAdminGuest(
  pathname: string,
  hasSessionCookie: boolean,
): boolean {
  return isAdminPagePath(pathname) && !hasSessionCookie;
}

/**
 * Send guests to the prerendered Next.js login page instead of streaming
 * `/admin` through the Worker until CPU limits abort the RSC redirect.
 */
export function adminGuestLoginPath(
  pathname: string,
  searchParams: URLSearchParams,
): string {
  const fromQuery = searchParams.get("next");
  const fallback = pathname === "/admin/login" ? "/admin" : pathname;
  const next = safeNextPath(fromQuery || fallback);
  return `/prihlaseni?next=${encodeURIComponent(next)}`;
}
