export const SESSION_MEMORY_VERSION = 1;
export const SESSION_MEMORY_TTL_SECONDS = 60 * 60 * 24 * 30;
export const HOMEPAGE_VIEWER_COOKIE = "setrik_home_viewer";
export const CART_SESSION_COOKIE = "cart_session";

export type AnonymousSessionResolution = {
  sessionId: string;
  resetReason: "new" | "invalid" | null;
};

export type SessionMemoryCookieOptions = {
  httpOnly: boolean;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
};

export type SessionMemorySnapshot = {
  version: number;
  viewerKey: string | null;
  sessionId: string | null;
  expiresInSeconds: number;
  persona: string;
  signals: {
    interactionCount: number;
    clickedStores: string[];
    clickedCategories: string[];
    cartItemCount: number;
    watchlistCount: number;
    preferredStoreId: string | null;
    preferredStoreSource: string;
    preferredStoreConfidence?: string;
  };
  privacy: {
    anonymousOnly: boolean;
    containsSensitiveData: false;
    storage: "cookie_id_plus_server_events";
  };
};

const SESSION_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{7,79}$/;

export function randomAnonymousSessionId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `viewer-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function isValidAnonymousSessionId(value: string | null | undefined): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return SESSION_ID_PATTERN.test(trimmed);
}

export function resolveAnonymousSessionId(
  value: string | null | undefined,
): AnonymousSessionResolution {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (isValidAnonymousSessionId(trimmed)) {
    return { sessionId: trimmed, resetReason: null };
  }
  return {
    sessionId: randomAnonymousSessionId(),
    resetReason: trimmed ? "invalid" : "new",
  };
}

export function sessionMemoryCookieOptions(httpOnly = false): SessionMemoryCookieOptions {
  return {
    httpOnly,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MEMORY_TTL_SECONDS,
  };
}

export function buildViewerKey(userId: string | null, anonymousSessionId: string | null): string | null {
  if (userId) return `user:${userId}`;
  if (anonymousSessionId && isValidAnonymousSessionId(anonymousSessionId)) {
    return `anon:${anonymousSessionId}`;
  }
  return null;
}

export function buildSessionMemorySnapshot(params: {
  viewerKey: string | null;
  sessionId: string | null;
  persona: string;
  clickHistory: {
    eventCount: number;
    clickedStores: string[];
    clickedCategories: string[];
  };
  cartItemCount: number;
  watchlistCount: number;
  preferredStoreId: string | null;
  preferredStoreSource: string;
  preferredStoreConfidence?: string;
}): SessionMemorySnapshot {
  return {
    version: SESSION_MEMORY_VERSION,
    viewerKey: params.viewerKey,
    sessionId: params.sessionId,
    expiresInSeconds: SESSION_MEMORY_TTL_SECONDS,
    persona: params.persona,
    signals: {
      interactionCount: params.clickHistory.eventCount,
      clickedStores: params.clickHistory.clickedStores.slice(0, 12),
      clickedCategories: params.clickHistory.clickedCategories.slice(0, 12),
      cartItemCount: params.cartItemCount,
      watchlistCount: params.watchlistCount,
      preferredStoreId: params.preferredStoreId,
      preferredStoreSource: params.preferredStoreSource,
      preferredStoreConfidence: params.preferredStoreConfidence,
    },
    privacy: {
      anonymousOnly: params.viewerKey?.startsWith("anon:") ?? true,
      containsSensitiveData: false,
      storage: "cookie_id_plus_server_events",
    },
  };
}
