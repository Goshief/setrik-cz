import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import {
  HomeShoppingListPanelView,
  resolveHomeShoppingListRows,
} from "./HomeShoppingListPanel";
import { computeCartScenarios } from "@/lib/shoppingListScenarios";

// The view tests do not mount the provider or need a Supabase client.
vi.mock("@/hooks/useShoppingList", () => ({ useShoppingList: vi.fn() }));

type ElementProps = {
  children?: ReactNode;
  href?: string;
  "aria-label"?: string;
  onClick?: () => void;
  disabled?: boolean;
};

function findElement(
  node: ReactNode,
  predicate: (props: ElementProps) => boolean,
): ReactElement<ElementProps> | null {
  if (!isValidElement(node)) return null;
  const element = node as ReactElement<ElementProps>;
  if (predicate(element.props)) return element;
  let found: ReactElement<ElementProps> | null = null;
  Children.forEach(element.props.children, (child) => {
    if (!found) found = findElement(child, predicate);
  });
  return found;
}

function textFrom(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (!isValidElement(node)) return "";
  let text = "";
  Children.forEach(
    (node as ReactElement<ElementProps>).props.children,
    (child) => {
      text += textFrom(child);
    },
  );
  return text;
}

const offer: OfferRow = {
  id: "1",
  store_id: "lidl",
  extracted_name: "Máslo 250 g",
  normalized_name: "maslo 250 g",
  price_total: 49.9,
  brand: null,
  category: "Mléčné",
  unit_price_value: null,
  unit_price_unit: null,
  review_status: null,
  review_reason: null,
  valid_from: "2020-01-01",
  valid_to: "2099-12-31",
  pack_qty: 0.25,
  pack_unit_qty: 0.25,
  pack_unit: "kg",
};

const entry: ShoppingListEntry = {
  listKey: "p:1",
  type: "product",
  label: "Máslo 250 g",
  offerId: "1",
  quantity: 3,
};

describe("HomeShoppingListPanel", () => {
  it.each([
    ["Víno bílé", "vino_bile.webp"],
    ["Pivo světlé", "pivo.webp"],
    ["Mandarinky", "mandarinka.webp"],
    ["Zelí Bílé", "zeli.webp"],
    ["Kuřecí šunka", "sunka.webp"],
    ["Zelený čaj", "zeleny_caj.webp"],
    ["Černý čaj", "cerny_caj.webp"],
    ["Instantní káva", "instantni_kava.webp"],
  ])("zobrazí ilustrační obrázek %s i bez aktuální nabídky", (label, filename) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    try {
      const [row] = resolveHomeShoppingListRows([{ ...entry, label }], []);
      expect(row.imageUrl).toBeNull();
      expect(row.fallbackUrl).toBe(
        `https://example.supabase.co/storage/v1/object/public/product-types/${filename}`,
      );
      expect(row.illustrationUrl).toMatch(/^\//);
      expect(row.rowTotal).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("zobrazuje provider data, skutečnou quantity a řádkový součet", () => {
    const tree = HomeShoppingListPanelView({
      entries: [entry],
      offers: [offer],
      checked: new Set(),
      onToggleChecked: vi.fn(),
      onRemove: vi.fn(),
      onIncrement: vi.fn(),
      onDecrement: vi.fn(),
    });

    expect(textFrom(tree)).toContain("1 položka · 3 ks");
    expect(textFrom(tree)).toContain("3 ks");
    expect(textFrom(tree)).toContain("250 g");
    expect(textFrom(tree)).toContain("Lidl");
    expect(textFrom(tree)).toContain("149,7 Kč");
    expect(textFrom(tree)).not.toContain("0.25 0.25 kg");
    expect(textFrom(tree)).not.toContain("Máslo 250 g250 g");
  });

  it("používá stejnou nepodmíněnou cenu jako shopping scénář", () => {
    const pricedOffer: OfferRow = {
      ...offer,
      price_total: 49.9,
      price_after_sale: 45,
      price_with_loyalty_card: 30,
      has_loyalty_card_price: true,
    };

    const [row] = resolveHomeShoppingListRows([entry], [pricedOffer]);
    const scenarios = computeCartScenarios([entry], [pricedOffer]);

    expect(row?.rowTotal).toBe(135);
    expect(row).toMatchObject({
      entry,
      title: "Máslo",
      packaging: "250 g",
    });
    expect(row?.entry.listKey).toBe(entry.listKey);
    expect(scenarios.bestPayTotal).toBe(row?.rowTotal);
  });

  it("odebrání volá existující callback a CTA vede na novou route", () => {
    const onRemove = vi.fn();
    const tree = HomeShoppingListPanelView({
      entries: [entry],
      offers: [offer],
      checked: new Set(),
      onToggleChecked: vi.fn(),
      onRemove,
      onIncrement: vi.fn(),
      onDecrement: vi.fn(),
    });

    findElement(tree, (props) =>
      props["aria-label"]?.startsWith("Odebrat:") === true,
    )?.props.onClick?.();

    expect(onRemove).toHaveBeenCalledOnce();
    expect(
      findElement(
        tree,
        (props) => props.href === "/muj-nakupni-seznam",
      ),
    ).not.toBeNull();
  });

  it("zobrazuje empty state s CTA pro hledání nabídek", () => {
    const tree = HomeShoppingListPanelView({
      entries: [],
      offers: [],
      checked: new Set(),
      onToggleChecked: vi.fn(),
      onRemove: vi.fn(),
      onIncrement: vi.fn(),
      onDecrement: vi.fn(),
    });

    expect(textFrom(tree)).toContain("Seznam je zatím prázdný");
    expect(findElement(tree, (props) => props.href === "/hledani")).not.toBeNull();
  });

  it("mění quantity přes správný listKey a při 1 drží existující minimum", () => {
    const onIncrement = vi.fn();
    const onDecrement = vi.fn();
    const tree = HomeShoppingListPanelView({
      entries: [entry],
      offers: [offer],
      checked: new Set(),
      onToggleChecked: vi.fn(),
      onRemove: vi.fn(),
      onIncrement,
      onDecrement,
    });

    findElement(tree, (props) =>
      props["aria-label"]?.startsWith("Zvýšit množství:") === true,
    )?.props.onClick?.();
    findElement(tree, (props) =>
      props["aria-label"]?.startsWith("Snížit množství:") === true,
    )?.props.onClick?.();

    expect(onIncrement).toHaveBeenCalledWith(entry.listKey);
    expect(onDecrement).toHaveBeenCalledWith(entry.listKey);

    const minimumTree = HomeShoppingListPanelView({
      entries: [{ ...entry, quantity: 1 }],
      offers: [offer],
      checked: new Set(),
      onToggleChecked: vi.fn(),
      onRemove: vi.fn(),
      onIncrement,
      onDecrement,
    });
    const minus = findElement(minimumTree, (props) =>
      props["aria-label"]?.startsWith("Snížit množství:") === true,
    );
    expect(minus?.props.disabled).toBe(true);
  });

  it("používá existující hook bez druhého provideru nebo lokální kopie entries", () => {
    const panelSource = readFileSync(
      new URL("./HomeShoppingListPanel.tsx", import.meta.url),
      "utf8",
    );
    expect(panelSource).toContain("incrementQuantity");
    expect(panelSource).toContain("decrementQuantity");
    expect(panelSource).not.toContain("<ShoppingListProvider");
    expect(panelSource).not.toMatch(/useState<ShoppingListEntry\[\]>/);
  });
});

