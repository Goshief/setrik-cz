import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { AddLeafletForm, type AdminVisibleLeaflet } from "@/app/admin/letaky/AddLeafletForm";

export const metadata = {
  title: "Přidat leták | Administrace",
};

export default async function AdminLeafletsPage() {
  const { supabase } = await requireAdminPage("/admin/letaky");
  const { data } = await supabase.rpc("get_active_leaflet_documents");
  const leaflets = (Array.isArray(data) ? data : []).flatMap((row): AdminVisibleLeaflet[] => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id : "";
    const retailerId = typeof item.retailer_id === "string" ? item.retailer_id : "";
    const validFrom = typeof item.valid_from === "string" ? item.valid_from : "";
    const validTo = typeof item.valid_to === "string" ? item.valid_to : "";
    if (!id || !retailerId || !validFrom || !validTo) return [];
    return [{
      id,
      retailer_id: retailerId,
      filename: typeof item.filename === "string" ? item.filename : null,
      valid_from: validFrom,
      valid_to: validTo,
    }];
  });

  return (
    <main style={{ width: "min(980px, calc(100% - 32px))", margin: "0 auto", padding: "28px 0 64px", display: "grid", gap: 18 }}>
      <p style={{ margin: 0 }}><Link href="/admin">← Administrace</Link></p>
      <header style={{ display: "grid", gap: 8 }}>
        <h1 style={{ margin: 0 }}>Přidat leták</h1>
        <p style={{ margin: 0, maxWidth: 680 }}>
          Vyber obchod, napiš název, nastav platnost a nahraj PDF. Když máš přímý odkaz na PDF z Albertu, Lidlu, Kauflandu nebo Tety, můžeš místo souboru vložit ten odkaz. Leták se na <Link href="/letaky">/letaky</Link> ukáže jen ve dnech zadané platnosti.
        </p>
      </header>
      <AddLeafletForm leaflets={leaflets} />
    </main>
  );
}
