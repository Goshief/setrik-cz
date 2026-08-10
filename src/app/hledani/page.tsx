import { redirect } from "next/navigation";
import { buildAkceAliasTarget } from "@/lib/akceOffersPage";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Historická route zůstává funkční jako alias. Výsledky už nemají druhý loader
 * ani druhou kartovou implementaci.
 */
export default async function HledaniAliasPage({ searchParams }: PageProps) {
  redirect(buildAkceAliasTarget((await searchParams) ?? {}));
}
