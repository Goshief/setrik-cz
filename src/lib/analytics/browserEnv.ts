import { allowsOptionalAnalytics } from "@/lib/privacyConsent";

/** Browser helpers for optional analytics: fail closed without consent. */
type BrowserGlobal = typeof globalThis & { window?: Window };

export function isBrowser(): boolean {
  if (typeof globalThis === "undefined") return false;
  const candidate = globalThis as BrowserGlobal;
  return typeof candidate.window !== "undefined" && candidate.window != null;
}

export function getBrowserWindow(): Window | undefined {
  return isBrowser() ? (globalThis as BrowserGlobal).window : undefined;
}

export function getBrowserNavigator(): Navigator | undefined {
  return getBrowserWindow()?.navigator;
}

export function dispatchAnalyticsCustomEvent(
  name: string,
  payload: Record<string, unknown>,
): void {
  const win = getBrowserWindow();
  if (!win || !allowsOptionalAnalytics() || typeof CustomEvent === "undefined") return;
  try {
    win.dispatchEvent(new CustomEvent("setrik-track-event", { detail: { name, payload } }));
  } catch {
    /* optional analytics never block UI */
  }
}

export function postAnalyticsJson(url: string, body: string): void {
  if (!isBrowser() || !allowsOptionalAnalytics()) return;
  try {
    const navigatorRef = getBrowserNavigator();
    if (navigatorRef && typeof navigatorRef.sendBeacon === "function") {
      navigatorRef.sendBeacon(url, new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "same-origin",
    });
  } catch {
    /* optional analytics never block UI */
  }
}
