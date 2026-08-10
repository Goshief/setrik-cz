import {
  buildOfferDetailStructuredData,
  serializeJsonLd,
} from "@/lib/offerDetailSeo";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";

export function OfferDetailStructuredData({
  viewModel,
}: {
  viewModel: OfferDetailViewModel;
}) {
  const data = buildOfferDetailStructuredData(viewModel);

  return (
    <>
      <script
        id="offer-detail-breadcrumb-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(data.breadcrumb) }}
      />
      <script
        id="offer-detail-product-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(data.product) }}
      />
    </>
  );
}
