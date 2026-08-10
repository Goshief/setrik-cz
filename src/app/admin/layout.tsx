import type { ReactNode } from "react";
import type { Metadata } from "next";
import { buildNoIndexMetadata } from "@/lib/seo/noIndexMetadata";

/** Admin routes must run in Node and avoid stale cached guard decisions. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = buildNoIndexMetadata(
  "Administrace | Setrik.cz",
  "Interni administrace aplikace Setrik.",
);

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
