export type ShoppingAssistantLiveQuery = {
  search: string;
  maxPrice: number | null;
  sort: "price" | "unit_price";
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function parseShoppingAssistantLiveQuery(
  input: string,
): ShoppingAssistantLiveQuery | null {
  const raw = input.trim().slice(0, 160);
  if (!raw) return null;

  const normalized = normalize(raw);

  const localFeatureQuestion = [
    "nakupni seznam",
    "seznam",
    "kosik",
    "hlidac",
    "historie ceny",
    "setrik skore",
    "notifik",
    "oznamen",
    "sdilet",
    "sdileni",
    "qr kod",
    "pwa",
    "nainstalovat",
  ].some((token) => normalized.includes(token));
  if (localFeatureQuestion) return null;

  const asksForLiveData = [
    "nejlevnejsi",
    "kde koupit",
    "kolik stoji",
    "najdi",
    "do ",
    "pod ",
    "akce na",
    "sleva na",
    "cena ",
  ].some((token) => normalized.includes(token));

  if (!asksForLiveData) return null;

  const maxMatch = normalized.match(
    /(?:do|pod|max(?:imalne)?|nejvyse)\s*(\d+(?:[.,]\d+)?)\s*(?:kc)?/i,
  );
  const maxPrice = maxMatch
    ? Number(maxMatch[1]!.replace(",", "."))
    : null;

  let search = raw
    .replace(/(?:najdi mi|najdi|uka[zž] mi|kde koupit|kolik stoj[ií])/gi, " ")
    .replace(/(?:nejlevn[eě]j[sš][ií]|nejlep[sš][ií]|aktu[aá]ln[ií])/gi, " ")
    .replace(/(?:akce|sleva)\s+na/gi, " ")
    .replace(/(?:do|pod|max(?:im[aá]ln[eě])?|nejv[yý][sš]e)\s*\d+(?:[.,]\d+)?\s*(?:k[cč])?/gi, " ")
    .replace(/(?:za\s+kg|za\s+litr|podle\s+jednotkov[eé]\s+ceny)/gi, " ")
    .replace(/[?!,:;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (search.length < 2) {
    search = raw.trim();
  }

  const sort =
    normalized.includes("za kg") ||
    normalized.includes("za litr") ||
    normalized.includes("jednotkov")
      ? "unit_price"
      : "price";

  return {
    search: search.slice(0, 100),
    maxPrice:
      maxPrice != null && Number.isFinite(maxPrice) && maxPrice > 0
        ? Math.min(maxPrice, 100_000)
        : null,
    sort,
  };
}
