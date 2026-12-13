export const BEANS_EXTRA_TASKS = [
  { id: "search", title: "Vyhledej produkt", href: "/akce" },
  { id: "offer_detail", title: "Otevři detail nabídky", href: "/akce" },
  { id: "compare", title: "Porovnej ceny ve více obchodech", href: "/akce" },
  { id: "shopping_add", title: "Přidej produkt do nákupního seznamu", href: "/akce" },
  { id: "shopping_check", title: "Označ položku jako nakoupenou", href: "/nabidkova-karta" },
  { id: "leaflet_open", title: "Otevři aktuální leták", href: "/letaky" },
  { id: "leaflet_page", title: "Přejdi na další stranu letáku", href: "/letaky" },
  { id: "price_watch", title: "Nastav hlídač ceny", href: "/akce" },
] as const;

export type BeansExtraTask = (typeof BEANS_EXTRA_TASKS)[number]["id"];

export function isBeansExtraTask(value: unknown): value is BeansExtraTask {
  return BEANS_EXTRA_TASKS.some(({ id }) => id === value);
}
