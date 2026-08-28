import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-guard";
import { resolveContentEntries } from "@/lib/content";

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
  const next = new URLSearchParams({ sekce: "nabidky" });
  if (offerId) next.set("offerId", offerId);
  redirect(`/admin/content?${next.toString()}`);
}
