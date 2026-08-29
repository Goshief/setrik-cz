"use client";

import { useEffect, useState } from "react";
import {
  emptyAdminEditorData,
  type AdminEditorData,
} from "@/lib/adminEditorData";
import { adminErrorMessage } from "@/lib/admin/apiError";

type Status = "idle" | "loading" | "ready" | "error";

export function useAdminEditorData(enabled: boolean): {
  data: AdminEditorData;
  status: Status;
  error: string | null;
} {
  const [data, setData] = useState<AdminEditorData>(emptyAdminEditorData);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || ready || error) return;

    const controller = new AbortController();

    void fetch("/api/admin/editor-data", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as
          | (AdminEditorData & { error?: unknown })
          | null;
        if (!response.ok) {
          throw new Error(adminErrorMessage(body, "Katalog nabídek se nepodařilo načíst."));
        }
        if (!body || !Array.isArray(body.realItems)) {
          throw new Error("Katalog nabídek má neočekávaný tvar.");
        }
        return body;
      })
      .then((body) => {
        if (controller.signal.aborted) return;
        setData(body);
        setError(null);
        setReady(true);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setData(emptyAdminEditorData());
        setReady(false);
        setError(caught instanceof Error ? caught.message : "Katalog nabídek se nepodařilo načíst.");
      });

    return () => controller.abort();
  }, [enabled, ready, error]);

  const status: Status = !enabled
    ? ready
      ? "ready"
      : "idle"
    : error
      ? "error"
      : ready
        ? "ready"
        : "loading";

  return { data, status, error };
}
