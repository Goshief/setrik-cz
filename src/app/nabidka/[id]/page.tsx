import { notFound, redirect } from "next/navigation";
import { loadOfferDetailById } from "@/lib/loadOfferDetail";

type PageProps = {
  params: Promise<{ id: string }>;
};

/** Stará URL `/nabidka/[id]` → kanonická `/nabidky/[slug]`. */
export default async function LegacyNabidkaRedirect({ params }: PageProps) {
  const { id } = await params;
  const result = await loadOfferDetailById(id);
  if (result.kind === "error") {
    console.error("[offer-detail] legacy redirect load failed", {
      offerId: result.offerId,
      code: result.error.code,
      message: result.error.message,
      details: result.error.details,
      hint: result.error.hint,
    });
    throw new Error(`OFFER_DETAIL_LOAD_FAILED:${result.error.code}`);
  }
  if (result.kind === "not_found" || result.kind === "unavailable") notFound();
  redirect(result.viewModel.identity.canonicalPath);
}
