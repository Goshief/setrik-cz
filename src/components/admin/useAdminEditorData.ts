"use client";

import { useEffect, useState } from "react";
import {
  emptyAdminEditorData,
  type AdminEditorData,
} from "@/lib/loadAdminEditorData";

type Status = "idle" | "loading" | "ready" | "error";

export function useAdminEditorData(enabled: boolean): {
  data: AdminEditorData;
  status: Status;
  error: string | null;
} {
  const [data, setData] = useState<AdminEditorData>(emptyAdminEditorData);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    setStatus("loading");
    setError(null);

    void fetch("/api/admin/editor-data", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as
          | (AdminEditorData & { error?: string })
          | null;
        if (!response.ok) {
          throw new Error(body?.error || "Katalog nabídek se nepodařilo načíst.");
        }
        if (!body || !Array.isArray(body.realItems)) {
          throw new Error("Katalog nabídek má neočekávaný tvar.");
        }
        if (!controller.signal.aborted) {
          setData(body);
          setStatus("ready");
        }
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setData(emptyAdminEditorData());
        setStatus("error");
        setError(caught instanceof Error ? caught.message : "Katalog nabídek se nepodařilo načíst.");
      });

    return () => controller.abort();
  }, [enabled]);

  return { data, status, error };
}
