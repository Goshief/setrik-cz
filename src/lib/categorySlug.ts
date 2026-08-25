export function categorySlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("cs-CZ")
    .trim()
    .replace(/&/g, " a ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function resolveCategoryFromSlug(
  categories: readonly string[],
  slug: string,
): string | null {
  const wanted = categorySlug(decodeURIComponent(slug));
  return categories.find((category) => categorySlug(category) === wanted) ?? null;
}
