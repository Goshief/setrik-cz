"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { flushAnalytics, trackAnalyticsEvent, trackPageView } from "@/lib/analytics/client";

function isAdminPath(pathname: string | null): boolean {
  return Boolean(pathname && (pathname === "/admin" || pathname.startsWith("/admin/")));
}

function recentlyTracked(key: string, windowMs: number): boolean {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < windowMs;
  } catch {
    return false;
  }
}

function markTracked(key: string): void {
  try {
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || isAdminPath(pathname)) return;
    if (lastPath.current === pathname && recentlyTracked(`setrik_pv_${pathname}`, 800)) {
      return;
    }
    lastPath.current = pathname;
    markTracked(`setrik_pv_${pathname}`);
    trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    function onError() {
      if (isAdminPath(pathname)) return;
      if (recentlyTracked("setrik_error_seen", 10_000)) return;
      markTracked("setrik_error_seen");
      trackAnalyticsEvent("error_seen", { pathname: pathname ?? "/" });
    }
    function onPageHide() {
      flushAnalytics();
    }
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") flushAnalytics();
    }
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onError);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onError);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  return children;
}
