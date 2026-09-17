import { describe, expect, it } from "vitest";
import {
  RECOVERY_BRANCHES,
  RECOVERY_LEAFLETS,
  RECOVERY_OFFER_ID_BASE,
  RECOVERY_OFFERS,
} from "@/lib/recoveryCatalog";
import {
  filterRecoveryOfferRows,
  findRecoveryOfferRowById,
  findRecoveryStoreBranch,
  recoveryBranchesInBoundingBox,
  recoveryLeafletDocuments,
  recoveryOfferRows,
  recoveryStoreBranches,
} from "@/lib/recoveryCatalogRuntime";

describe("recoveryCatalogRuntime", () => {
  it("exposes stable public offer rows for the bundled Worker catalog", () => {
    const rows = recoveryOfferRows();
    expect(rows).toHaveLength(RECOVERY_OFFERS.length);
    expect(rows[0]?.id).toBe(String(RECOVERY_OFFER_ID_BASE));
    expect(rows.every((row) => row.source_type === "leaflet")).toBe(true);
    expect(rows.every((row) => row.review_status === "approved")).toBe(true);
    expect(rows.every((row) => row.is_active_today === true)).toBe(true);
    expect(findRecoveryOfferRowById(String(RECOVERY_OFFER_ID_BASE))?.extracted_name).toBe(
      "Máslo 250 g",
    );
    expect(findRecoveryOfferRowById("330")).toBeNull();
  });

  it("filters bundled offers by search without a database", () => {
    const butter = filterRecoveryOfferRows({ search: "máslo" });
    expect(butter.length).toBeGreaterThanOrEqual(3);
    expect(
      butter.every((row) =>
        String(row.extracted_name ?? "")
          .toLocaleLowerCase("cs-CZ")
          .includes("máslo"),
      ),
    ).toBe(true);
    expect(filterRecoveryOfferRows({ storeId: "lidl" })).toHaveLength(4);
    expect(filterRecoveryOfferRows({ search: "xyzzy-not-in-catalog" })).toEqual(
      [],
    );
  });

  it("keeps Vyškov branch ids stable for store and location fallbacks", () => {
    const branches = recoveryStoreBranches();
    expect(branches).toHaveLength(RECOVERY_BRANCHES.length);
    expect(recoveryStoreBranches("lidl")).toEqual([
      expect.objectContaining({
        id: "c0ffeeee-b001-4000-8000-000000000001",
        branch_name: "Lidl Vyškov",
        city: "Vyškov",
      }),
    ]);
    expect(
      findRecoveryStoreBranch(
        "lidl",
        "c0ffeeee-b001-4000-8000-000000000001",
      )?.branch_name,
    ).toBe("Lidl Vyškov");

    const vyskov = recoveryBranchesInBoundingBox({
      minLat: 49.25,
      maxLat: 49.31,
      minLon: 16.96,
      maxLon: 17.03,
    });
    expect(vyskov).toHaveLength(4);
    expect(
      recoveryBranchesInBoundingBox({
        minLat: 50,
        maxLat: 51,
        minLon: 14,
        maxLon: 15,
      }),
    ).toEqual([]);
  });

  it("turns recovery leaflets into parseable document rows", () => {
    const documents = recoveryLeafletDocuments();
    expect(documents).toHaveLength(RECOVERY_LEAFLETS.length);
    expect(documents.every((row) => row.has_stored_document)).toBe(true);
    expect(documents[0]?.id).toBe("c0ffeeee-0001-4000-8000-000000000001");
  });
});
