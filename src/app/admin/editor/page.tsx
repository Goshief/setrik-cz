import { requireAdminPage } from "@/lib/admin-guard";
import { resolveContentEntries } from "@/lib/content";
import { loadOfferAdminOverrideDetail } from "@/lib/offerAdminOverrideDetail";
import { loadAdminEditorData } from "@/lib/loadAdminEditorData";
import { AdminProductEditorClient } from "@/components/admin/AdminProductEditorClient";
import { loadOptionalAdminData } from "@/lib/loadOptionalAdminData";
import Link from "next/link";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata() {
  const content = await resolveContentEntries([
    "route.admin.editor.title",
    "route.admin.editor.subtitle",
  ]);

  return {
    title:
      content["route.admin.editor.title"]?.value ??
      "Produktova a editacni vrstva",
    description:
      content["route.admin.editor.subtitle"]?.value ??
      "Content management, SEO, synonyma, matching a review queue.",
  };
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function AdminEditorialPage({ searchParams }: PageProps) {
  await requireAdminPage("/admin/editor");

  const params = (await searchParams) ?? {};
  const offerId = firstParam(params.offerId).trim();

  const [routeContent, workspace] = await Promise.all([
    resolveContentEntries(["route.admin.editor.title", "route.admin.editor.subtitle"]),
    loadOptionalAdminData(async () => {
      const [editorData, offerOverrideDetail] = await Promise.all([
        loadAdminEditorData(),
        offerId ? loadOfferAdminOverrideDetail(offerId) : Promise.resolve(null),
      ]);
      return { editorData, offerOverrideDetail };
    }),
  ]);
  const editorData = workspace?.editorData;
  const offerOverrideDetail = workspace?.offerOverrideDetail ?? null;

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: 24, display: "grid", gap: 14 }}>
      <header style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 14 }}>
        <h1 style={{ margin: 0 }}>
          {routeContent["route.admin.editor.title"]?.value ?? "Produktovy editor"}
        </h1>
        <p style={{ margin: "6px 0 0", color: "#475569" }}>
          {routeContent["route.admin.editor.subtitle"]?.value ??
            "Primarni workflow: najit homepage kartu, otevrit podle offer_id, upravit a ulozit."}
        </p>
        <div style={{ marginTop: 8, color: "#64748b", fontSize: 13 }}>
          Homepage builder | Builder homepage feedu
        </div>
      </header>

      {editorData ? <AdminProductEditorClient
        selectedOffer={offerOverrideDetail}
        homepageItems={editorData.homepageItems}
        realItems={editorData.realItems}
        debugItems={editorData.debugItems}
        missingImageItems={editorData.missingImageItems}
        featuredItems={editorData.featuredItems}
        hiddenItems={editorData.hiddenItems}
        homepagePreviewCount={editorData.homepagePreviewCount}
        publicHomepageCount={editorData.publicHomepageCount}
      /> : (
        <section role="status">
          <h2>Data editoru se nepodařilo načíst</h2>
          <p>Obnovte stránku pro nové načtení. Prázdný katalog nepovažujeme za platná data.</p>
          <Link href="/admin">Zpět do administrace</Link>
        </section>
      )}
    </div>
  );
}
