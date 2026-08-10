import { describe, expect, it } from "vitest";
import {
  PRODUCT_TYPE_IMAGE_KEYS,
  getProductTypeImageUrl,
  inferProductTypeImageKey,
  isGenericProductTypeStorageKey,
  isTrustedProductTypeStorageKey,
} from "@/lib/product-types";

describe("product type image catalog", () => {
  it("obsahuje jen přesné ověřené české objekty", () => {
    expect(PRODUCT_TYPE_IMAGE_KEYS).toHaveLength(70);
    expect(PRODUCT_TYPE_IMAGE_KEYS).toEqual(expect.arrayContaining([
      "cola.png",
      "jahody.png",
      "pastika.png",
      "penne.png",
      "piskoty.png",
      "platkovy_syr.png",
      "pomeranc.png",
      "pudink.png",
      "rajce.png",
      "rohlik.png",
      "rybi_prsty.png",
      "ryze.png",
      "salam.png",
      "slanina.png",
      "smetana.png",
      "steak.png",
      "sunka.png",
      "svestka.png",
      "syr.png",
      "toastovy_chleb.png",
      "tortilla.png",
      "tunak.png",
      "tvrdy_syr.png",
      "vejce.png",
      "veprove_maso.png",
    ]));

    for (const key of PRODUCT_TYPE_IMAGE_KEYS) {
      expect(isGenericProductTypeStorageKey(key)).toBe(true);
      expect(isTrustedProductTypeStorageKey(key)).toBe(true);
      expect(getProductTypeImageUrl(key)).toContain(`/${key}`);
    }
  });

  it("převádí podporované legacy aliasy na český kanonický objekt", () => {
    expect(getProductTypeImageUrl("butter")).toContain("/maslo.png");
    expect(getProductTypeImageUrl("cheese.png")).toContain("/syr.png");
    expect(getProductTypeImageUrl("mandarins")).toContain("/mandarinka.png");
  });

  it.each([
    "cokolada",
    "pivo",
    "alkohol_lahev",
    "kofola",
    "energetak",
    "placeholder",
  ])("odmítne neověřený katalogový klíč %s", (key) => {
    expect(isTrustedProductTypeStorageKey(key)).toBe(false);
    expect(getProductTypeImageUrl(key)).toBeNull();
  });
});

describe("inferProductTypeImageKey", () => {
  it("automaticky rozpozná kanonický název každého souboru v katalogu", () => {
    for (const key of PRODUCT_TYPE_IMAGE_KEYS) {
      const title = key.replace(/\.png$/, "").replaceAll("_", " ");
      expect(inferProductTypeImageKey(title), key).toBe(key);
    }
  });

  it.each([
    ["Coca-cola 1,5 l", "cola.png"],
      ["coc COLA 5 L", "cola.png"],
      ["Kofola 2 l", "cola.png"],
    ["Jahoda 250 g", "jahody.png"],
    ["Jahody 500 g", "jahody.png"],
    ["Paštika 100 g", "pastika.png"],
    ["Pomeranče 1 kg", "pomeranc.png"],
    ["Rajčata 500 g", "rajce.png"],
    ["Rohlíky 6 ks", "rohlik.png"],
    ["Rybí prsty 450 g", "rybi_prsty.png"],
    ["Šunka nejvyšší jakosti", "sunka.png"],
    ["Švestky 1 kg", "svestka.png"],
    ["Toastový chléb 500 g", "toastovy_chleb.png"],
    ["Tuňák ve vlastní šťávě", "tunak.png"],
    ["Vepřové maso 1 kg", "veprove_maso.png"],
    ["Hovězí přední 1 kg", "hovezi_maso.png"],
    ["Kuřecí stehenní řízky", "kureci_stehno.png"],
    ["Vepřová krkovice 1 kg", "veprove_maso.png"],
    ["Vepřová kýta 1 kg", "veprove_maso.png"],
  ])("sjednotí české tvary a ignoruje velikost balení: %s", (title, expected) => {
    expect(inferProductTypeImageKey(title)).toBe(expected);
  });

  it("upřednostní přesný sýrový typ před obecným sýrem", () => {
    expect(inferProductTypeImageKey("Eidam plátky 100 g")).toBe("platkovy_syr.png");
    expect(inferProductTypeImageKey("Tvrdý sýr 200 g")).toBe("tvrdy_syr.png");
  });

  it("rozpozná bílý jogurt podle názvu i produktové rodiny", () => {
    expect(inferProductTypeImageKey("Jogurt Bílý 3 %", null, "jogurt bily 3", "jogurt-bily", null, "Mléčné výrobky")).toBe("bily_jogurt.png");
  });

  it("použije obecný jogurt jen pro jogurt bez přesnějšího typu", () => {
    expect(inferProductTypeImageKey("Jogurt 150 g")).toBe("jogurt.png");
  });

  it("bezpečně rozpozná skutečný sýr", () => {
    expect(
      inferProductTypeImageKey(
        "Eidam 30 % plátky 100 g",
        null,
        "eidam 30 platky 100 g",
        null,
        null,
        "Mléčné výrobky",
      ),
    ).toBe("platkovy_syr.png");
  });

  it("nepovažuje sýrové chipsy za sýr a použije přesný obrázek chipsů", () => {
    expect(
      inferProductTypeImageKey(
        "Bramborové chipsy sýrové 150 g",
        null,
        "bramborove chipsy syrove 150 g",
        null,
        null,
        "Slané snacky",
      ),
    ).toBe("chipsy.png");
  });

  it("bezpečně rozpozná hroznové víno prodávané na hmotnost i při chybné kategorii", () => {
    expect(
      inferProductTypeImageKey(
        "Hroznové víno 500 g",
        null,
        "hroznove vino 500 g",
        null,
        null,
        "Alkohol",
      ),
    ).toBe("hrozny.png");
  });

  it("rozpozná produktový typ banány bez závislosti na obchodě", () => {
    expect(
      inferProductTypeImageKey(
        "Banány",
        null,
        "banany",
        "banany",
        null,
        "Ovoce a zelenina",
      ),
    ).toBe("banan.png");
    expect(
      inferProductTypeImageKey(
        "Banány",
        null,
        "banany",
        "banany",
        null,
        "Ovoce a zelenina",
      ),
    ).toBe("banan.png");
  });

  it("nepovažuje hroznový nápoj za hrozny", () => {
    expect(
      inferProductTypeImageKey(
        "Nápoj s příchutí hroznového vína 1 l",
        null,
        "napoj s prichuti hroznoveho vina 1 l",
        null,
        null,
        "Nápoje",
      ),
    ).toBeNull();
  });
});
