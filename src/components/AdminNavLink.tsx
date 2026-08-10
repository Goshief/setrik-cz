"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthOptional } from "@/components/AuthProvider";

export type AdminAccess = {
  userId: string;
  allowed: boolean;
};

type AdminCheckResponse = {
  ok?: unknown;
  user?: { id?: unknown } | null;
};

/**
 * Resolve navigation visibility through the same server-side authorization
 * contract used by protected admin pages and APIs. The browser must not query
 * `admin_users` directly because its RLS visibility can differ from the guard.
 */
export async function loadAdminNavAccess(
  userId: string,
  signal?: AbortSignal,
): Promise<AdminAccess> {
  try {
    const response = await fetch("/api/admin/check", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal,
    });
    if (!response.ok) return { userId, allowed: false };

    const body = (await response.json()) as AdminCheckResponse;
    return {
      userId,
      allowed: body.ok === true && body.user?.id === userId,
    };
  } catch {
    return { userId, allowed: false };
  }
}

export function adminNavIsVisible(
  userId: string | null | undefined,
  access: AdminAccess | null,
): boolean {
  return Boolean(userId && access?.userId === userId && access.allowed);
}

export function AdminNavLink({ className }: { className: string }) {
  const auth = useAuthOptional();
  const userId = auth?.user?.id;
  const [access, setAccess] = useState<AdminAccess | null>(null);

  useEffect(() => {
    if (auth?.loading || !userId) return;

    const controller = new AbortController();
    void loadAdminNavAccess(userId, controller.signal).then((nextAccess) => {
      if (!controller.signal.aborted) setAccess(nextAccess);
    });

    return () => {
      controller.abort();
    };
  }, [auth?.loading, userId]);

  if (!adminNavIsVisible(userId, access)) return null;

  return (
    <Link href="/admin" className={className}>
      Administrátor
    </Link>
  );
}
