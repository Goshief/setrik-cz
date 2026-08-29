import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/noIndexMetadata";
import { AdminShell } from "@/components/admin/shell/AdminShell";

/** Admin routes must run in Node and avoid stale cached guard decisions. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = buildNoIndexMetadata(
  "Administrace | Setrik.cz",
  "Interni administrace aplikace Setrik.",
);

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Načítání administrace…</p>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
