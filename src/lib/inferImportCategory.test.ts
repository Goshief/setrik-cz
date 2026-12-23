import { describe, expect, it } from "vitest";
import { inferImportCategory } from "./inferImportCategory";

describe("import category inference", () => {
  it.each([
    ["Český čerstvý kapr půlky · cena za 100 g", "Ryby"],
    ["VÁNOČKA S MÁSLEM A MEDEM", "Pečivo"],
    ["Nivea antiperspirant", "Drogerie"],
    ["SILVERCREST Nerezová pánev Premium", "Domácí potřeby"],
    ["BILLA Mozzarella", "Mléčné výrobky"],
    ["Rajčata cherry oválná", "Ovoce a zelenina"],
    ["Krůtí prsa", "Maso a uzeniny"],
    ["BIOTECHUSA Vánoční balíček", null],
    ["Kešu natural", "Potraviny"],
    ["CRANBERRIES", "Potraviny"],
    ["Arašídy pražené, solené", "Slané snacky"],
    ["Bánovecká motanička", "Mléčné výrobky"],
    ["", null],
  ])("classifies %s", (name, expected) => {
    expect(inferImportCategory(name)).toBe(expected);
  });
});
