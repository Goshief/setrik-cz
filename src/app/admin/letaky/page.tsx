import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-guard";

/**
 * Legacy leaflet administration URL.
 * Keep bookmarks working, but use only the unified CMS workspace.
 */
export default async function AdminLeafletsPage() {
  await requireAdminPage("/admin/letaky");
  redirect("/admin?sekce=letaky");
}
