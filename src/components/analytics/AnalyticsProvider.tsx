"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import {
  flushAnalytics,
  trackEvent,
  trackOfferInteraction,
  trackPageView,
} from "@/lib/analytics/client";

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

function impressionKey(offerId: string): string {
  return `setrik_imp_${offerId}`;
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
    if (isAdminPath(pathname)) return;
    const seen = new Set<string>();
    const observeEl = (el: Element) => {
      const offerId = (el as HTMLElement).dataset.offerId?.trim();
      if (!offerId || seen.has(offerId)) return;
      if (recentlyTracked(impressionKey(offerId), 30 * 60 * 1000)) {
        seen.add(offerId);
        return;
      }
      observer.observe(el);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          const offerId = el.dataset.offerId?.trim();
          if (!offerId || seen.has(offerId)) continue;
          seen.add(offerId);
          markTracked(impressionKey(offerId));
          observer.unobserve(el);
          trackOfferInteraction("impression", {
            offerId,
            storeId: el.dataset.storeId ?? null,
            category: el.dataset.category ?? null,
            placement: el.dataset.placement ?? "offer_card",
          });
        }
      },
      { threshold: 0.45 },
    );

    const scan = (root: ParentNode) => {
      if (root instanceof Element && root.matches("[data-offer-id]")) {
        observeEl(root);
      }
      root.querySelectorAll("[data-offer-id]").forEach(observeEl);
    };
    scan(document);
    const mutation = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) scan(node);
        });
      }
    });
    mutation.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutation.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    function onError() {
      if (isAdminPath(pathname)) return;
      if (recentlyTracked("setrik_error_seen", 10_000)) return;
      markTracked("setrik_error_seen");
      trackEvent("error_seen", { pathname: pathname ?? "/" });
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
