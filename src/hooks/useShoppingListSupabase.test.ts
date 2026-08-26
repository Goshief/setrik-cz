import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  selects: [] as string[],
  inserts: [] as Array<Record<string, unknown>>,
  selectError: null as Record<string, unknown> | null,
  insertError: null as Record<string, unknown> | null,
  deleteError: null as Record<string, unknown> | null,
  updateError: null as Record<string, unknown> | null,
  updateFailuresRemaining: 0,
  updateData: undefined as Record<string, unknown> | null | undefined,
  syncEvents: [] as string[],
  updates: [] as Array<{
    values: Record<string, unknown>;
    filters: Array<[string, unknown]>;
  }>,
  deletes: [] as Array<{ filters: Array<[string, unknown]> }>,
}));

const authState = vi.hoisted(() => ({
  current: {
    loading: false,
    session: { user: { id: "user-1" } } as { user: { id: string } } | null,
    user: { id: "user-1" } as { id: string } | null,
  },
}));

vi.mock("@/components/AuthProvider", () => ({
  useAuthOptional: () => authState.current,
}));

vi.mock("@/lib/supabaseClient", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/supabase/browser", () => ({
  createBrowserSupabaseClient: () => ({
    auth: {
      getUser: async () => ({
        data: { user: authState.current.user },
        error: authState.current.user ? null : { message: "Auth session missing" },
      }),
    },
    from: () => ({
      select: async (columns: string) => {
        database.selects.push(columns);
        return { data: database.rows, error: database.selectError };
      },
      insert: async (values: Record<string, unknown>) => {
        database.inserts.push(values);
        database.syncEvents.push("insert");
        return { error: database.insertError };
      },
      upsert: async (values: Record<string, unknown>) => {
        database.inserts.push(values);
        database.syncEvents.push("insert");
        return {
          data: null,
          error: database.insertError,
          status: database.insertError ? 401 : 201,
        };
      },
      update: (values: Record<string, unknown>) => {
        const filters: Array<[string, unknown]> = [];
        const execute = async () => {
          database.updates.push({ values, filters: [...filters] });
          database.syncEvents.push("update");
          const listKey = filters.find(([column]) => column === "list_key")?.[1];
          const shouldFail = database.updateFailuresRemaining > 0;
          if (shouldFail) database.updateFailuresRemaining--;
          return {
            data:
              database.updateData === undefined
                ? { list_key: listKey, quantity: values.quantity }
                : database.updateData,
            error: shouldFail ? database.updateError : null,
          };
        };
        const builder = {
          eq: (column: string, value: unknown) => {
            filters.push([column, value]);
            return builder;
          },
          select: () => builder,
          maybeSingle: execute,
          then: (
            resolve: (value: Awaited<ReturnType<typeof execute>>) => unknown,
            reject: (reason: unknown) => unknown,
          ) => execute().then(resolve, reject),
        };
        return builder;
      },
      delete: () => ({
        eq: (firstColumn: string, firstValue: unknown) => ({
          eq: async (secondColumn: string, secondValue: unknown) => {
            database.deletes.push({
              filters: [
                [firstColumn, firstValue],
                [secondColumn, secondValue],
              ],
            });
            return {
              data: null,
              error: database.deleteError,
              status: database.deleteError ? 401 : 204,
            };
          },
        }),
      }),
    }),
  }),
}));

vi.mock("@/components/ShoppingSyncNotice", () => ({
  ShoppingSyncNotice: () => null,
}));

import {
  ShoppingListProvider,
  shoppingSyncErrorFields,
  useShoppingList,
} from "./useShoppingList";

type ShoppingListValue = ReturnType<typeof useShoppingList>;

function createTestContainer(): Element {
  const documentStub: Record<string, unknown> = {
    nodeType: 9,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    activeElement: null,
    documentElement: { namespaceURI: "http://www.w3.org/1999/xhtml" },
  };
  documentStub.defaultView = {
    document: documentStub,
    HTMLIFrameElement: class HTMLIFrameElement {},
  };
  return {
    nodeType: 1,
    nodeName: "DIV",
    tagName: "DIV",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: documentStub,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as Element;
}

async function flushAsyncWork() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await Promise.resolve();
}

describe("ShoppingListProvider Supabase quantity sync", () => {
  const stored = new Map<string, string>();
  const localStorage = {
    getItem: vi.fn((key: string) => stored.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => stored.set(key, value)),
    removeItem: vi.fn((key: string) => stored.delete(key)),
    clear: vi.fn(() => stored.clear()),
    key: vi.fn(() => null),
    get length() {
      return stored.size;
    },
  };

  beforeEach(() => {
    stored.clear();
    database.rows = [];
    database.selects = [];
    database.inserts = [];
    database.updates = [];
    database.deletes = [];
    database.syncEvents = [];
    database.selectError = null;
    database.insertError = null;
    database.deleteError = null;
    database.updateError = null;
    database.updateFailuresRemaining = 0;
    database.updateData = undefined;
    authState.current = {
      loading: false,
      session: { user: { id: "user-1" } },
      user: { id: "user-1" },
    };
    vi.clearAllMocks();
    vi.stubGlobal("window", {
      localStorage,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function mount() {
    const observe = vi.fn<(value: ShoppingListValue) => void>();
    function Consumer() {
      observe(useShoppingList());
      return null;
    }
    const root = createRoot(createTestContainer());
    await act(async () => {
      root.render(
        createElement(
          ShoppingListProvider,
          null,
          createElement(Consumer),
        ),
      );
      await flushAsyncWork();
    });
    return {
      root,
      current: () => observe.mock.lastCall![0],
      rerender: async () => {
        await act(async () => {
          root.render(
            createElement(
              ShoppingListProvider,
              null,
              createElement(Consumer),
            ),
          );
          await flushAsyncWork();
        });
      },
    };
  }

  it("zachová strukturu Supabase response i neenumerovatelné Error údaje", () => {
    const cause = new Error("socket closed");
    const fields = shoppingSyncErrorFields("insert", "p:107", {
      data: null,
      status: 409,
      error: Object.assign(new Error("duplicate key"), {
        code: "23505",
        details: "Key already exists",
        hint: "Use upsert",
        statusCode: 409,
        cause,
      }),
    });
    expect(fields).toEqual({
      operation: "insert",
      listKey: "p:107",
      message: "duplicate key",
      code: "23505",
      details: "Key already exists",
      hint: "Use upsert",
      status: 409,
      statusCode: 409,
      name: "Error",
      cause: {
        name: "Error",
        message: "socket closed",
        code: null,
        status: null,
      },
    });
  });

  it("načte quantity ze Supabase", async () => {
    database.rows = [
      {
        list_key: "p:1",
        entry_type: "product",
        label: "Máslo",
        offer_id: "1",
        store_id: null,
        name_hint: null,
        quantity: 4,
      },
    ];
    const mounted = await mount();

    expect(mounted.current().entries[0]?.quantity).toBe(4);
    expect(database.selects[0]).not.toContain("category");
    act(() => mounted.root.unmount());
  });

  it("při merge zachová lokální quantity a propíše ji do DB", async () => {
    const local = {
      listKey: "p:1",
      type: "product",
      label: "Máslo",
      offerId: "1",
      quantity: 3,
    };
    stored.set("setrik_shopping_list_v1", JSON.stringify([local]));
    database.rows = [
      {
        list_key: "p:1",
        entry_type: "product",
        label: "Máslo",
        offer_id: "1",
        store_id: null,
        name_hint: null,
        quantity: 1,
      },
    ];
    const mounted = await mount();

    expect(mounted.current().entries[0]?.quantity).toBe(3);
    expect(database.updates).toContainEqual({
      values: { quantity: 3 },
      filters: [
        ["list_key", "p:1"],
        ["user_id", "user-1"],
      ],
    });
    act(() => mounted.root.unmount());
  });

  it("při přihlašovacím merge vloží lokální řádek bez category", async () => {
    stored.set(
      "setrik_shopping_list_v1",
      JSON.stringify([
        {
          listKey: "p:2",
          type: "product",
          label: "Mléko",
          offerId: "2",
          quantity: 2,
        },
      ]),
    );

    const mounted = await mount();

    expect(database.inserts).toHaveLength(1);
    expect(database.inserts[0]).toMatchObject({
      list_key: "p:2",
      offer_id: "2",
      quantity: 2,
    });
    expect(database.inserts[0]).not.toHaveProperty("category");
    act(() => mounted.root.unmount());
  });

  it("vloží quantity a synchronizuje increment, decrement i setQuantity", async () => {
    const mounted = await mount();

    act(() =>
      mounted.current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "1",
      }),
    );
    const listKey = mounted.current().entries[0]!.listKey;

    const updatesBeforeIncrement = database.updates.length;
    act(() => mounted.current().incrementQuantity(listKey));
    await act(flushAsyncWork);
    expect(database.updates).toHaveLength(updatesBeforeIncrement + 1);
    expect(database.inserts[0]).toEqual({
      user_id: "user-1",
      list_key: listKey,
      entry_type: "product",
      label: "Máslo",
      offer_id: "1",
      quantity: 1,
      store_id: null,
      name_hint: null,
      match_mode: "comparable",
      allow_different_brand: false,
      allow_different_package: false,
    });
    expect(database.updates.at(-1)).toEqual({
      values: { quantity: 2 },
      filters: [
        ["list_key", listKey],
        ["user_id", "user-1"],
      ],
    });
    expect(database.syncEvents.slice(-2)).toEqual(["insert", "update"]);

    const updatesBeforeDecrement = database.updates.length;
    act(() => mounted.current().decrementQuantity(listKey));
    await act(flushAsyncWork);
    expect(database.updates).toHaveLength(updatesBeforeDecrement + 1);
    expect(database.updates.at(-1)).toEqual({
      values: { quantity: 1 },
      filters: [
        ["list_key", listKey],
        ["user_id", "user-1"],
      ],
    });

    const updatesBeforeSet = database.updates.length;
    act(() => mounted.current().setQuantity(listKey, 4));
    await act(flushAsyncWork);
    expect(database.updates).toHaveLength(updatesBeforeSet + 1);
    expect(database.updates.at(-1)).toEqual({
      values: { quantity: 4 },
      filters: [
        ["list_key", listKey],
        ["user_id", "user-1"],
      ],
    });
    act(() => mounted.root.unmount());
  });

  it("uloží pravidlo substituce lokálně i do Supabase", async () => {
    const mounted = await mount();

    act(() =>
      mounted.current().addEntry({
        type: "product",
        label: "Madeta máslo",
        offerId: "1",
      }),
    );
    const listKey = mounted.current().entries[0]!.listKey;
    await act(flushAsyncWork);

    act(() =>
      mounted.current().setMatchPolicy(listKey, {
        mode: "substitute",
        allowDifferentBrand: true,
        allowDifferentPackage: false,
      }),
    );
    await act(flushAsyncWork);

    expect(mounted.current().entries[0]).toMatchObject({
      matchMode: "substitute",
      allowDifferentBrand: true,
      allowDifferentPackage: false,
    });
    expect(database.updates.at(-1)).toEqual({
      values: {
        match_mode: "substitute",
        allow_different_brand: true,
        allow_different_package: false,
      },
      filters: [
        ["list_key", listKey],
        ["user_id", "user-1"],
      ],
    });
    expect(JSON.parse(stored.get("setrik_shopping_list_v1")!)[0]).toMatchObject({
      matchMode: "substitute",
      allowDifferentBrand: true,
      allowDifferentPackage: false,
    });
    act(() => mounted.root.unmount());
  });

  it("UPDATE chybu nezahodí a zaloguje předchozí i novou quantity", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    database.updateError = {
      code: "42501",
      message: "permission denied for table user_shopping_list",
      details: "Denied by policy",
      hint: "Check authenticated session",
    };
    database.updateFailuresRemaining = 2;
    const mounted = await mount();

    act(() =>
      mounted.current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "1",
      }),
    );
    const listKey = mounted.current().entries[0]!.listKey;
    act(() => mounted.current().incrementQuantity(listKey));
    await act(flushAsyncWork);

    expect(consoleError).toHaveBeenCalledWith(
      "[setrik-shopping-sync] Supabase operation failed",
      expect.objectContaining({
        operation: "update",
        listKey,
        code: "42501",
        message: "permission denied for table user_shopping_list",
        details: "Denied by policy",
        hint: "Check authenticated session",
        status: null,
        statusCode: null,
      }),
    );
    expect(database.updates).toHaveLength(2);
    expect(mounted.current().entries[0]?.quantity).toBe(1);
    expect(JSON.parse(stored.get("setrik_shopping_list_v1")!)[0].quantity).toBe(1);
    act(() => mounted.root.unmount());
  });

  it("po první chybě quantity UPDATE jednou zopakuje a zachová lokální snapshot", async () => {
    database.updateError = {
      code: "57014",
      message: "statement timeout",
    };
    database.updateFailuresRemaining = 1;
    const mounted = await mount();

    act(() =>
      mounted.current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "1",
      }),
    );
    const listKey = mounted.current().entries[0]!.listKey;
    act(() => mounted.current().incrementQuantity(listKey));
    await act(flushAsyncWork);

    expect(database.updates.slice(-2)).toEqual([
      {
        values: { quantity: 2 },
        filters: [
          ["list_key", listKey],
          ["user_id", "user-1"],
        ],
      },
      {
        values: { quantity: 2 },
        filters: [
          ["list_key", listKey],
          ["user_id", "user-1"],
        ],
      },
    ]);
    expect(mounted.current().entries[0]?.quantity).toBe(2);
    expect(JSON.parse(stored.get("setrik_shopping_list_v1")!)[0].quantity).toBe(2);
    act(() => mounted.root.unmount());
  });

  it("UPDATE bez nalezeného řádku nenahlásí jako tichý úspěch", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    database.updateData = null;
    const mounted = await mount();

    act(() =>
      mounted.current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "1",
      }),
    );
    const listKey = mounted.current().entries[0]!.listKey;
    act(() => mounted.current().setQuantity(listKey, 4));
    await act(flushAsyncWork);

    expect(consoleError).toHaveBeenCalledWith(
      "[setrik-shopping-sync] Supabase operation failed",
      expect.objectContaining({
        operation: "update",
        listKey,
        code: "SHOPPING_LIST_UPDATE_NO_ROW",
      }),
    );
    expect(mounted.current().entries[0]?.quantity).toBe(1);
    act(() => mounted.root.unmount());
  });

  it("po změně session z null na user synchronizuje i dříve získaný callback", async () => {
    authState.current = { loading: false, session: null, user: null };
    stored.set(
      "setrik_shopping_list_v1",
      JSON.stringify([
        {
          listKey: "p:1",
          type: "product",
          label: "Máslo",
          offerId: "1",
          quantity: 1,
        },
      ]),
    );
    const mounted = await mount();
    const incrementBeforeSignIn = mounted.current().incrementQuantity;

    authState.current = {
      loading: false,
      session: null,
      user: { id: "user-2" },
    };
    await mounted.rerender();
    database.updates = [];

    act(() => incrementBeforeSignIn("p:1"));
    await act(flushAsyncWork);

    expect(database.updates.at(-1)).toEqual({
      values: { quantity: 2 },
      filters: [
        ["list_key", "p:1"],
        ["user_id", "user-2"],
      ],
    });
    act(() => mounted.root.unmount());
  });

  it("po odhlášení quantity UPDATE neodešle", async () => {
    database.rows = [
      {
        list_key: "p:1",
        entry_type: "product",
        label: "Máslo",
        offer_id: "1",
        store_id: null,
        name_hint: null,
        quantity: 1,
      },
    ];
    const mounted = await mount();

    authState.current = { loading: false, session: null, user: null };
    await mounted.rerender();
    database.updates = [];
    act(() => mounted.current().incrementQuantity("p:1"));
    await act(flushAsyncWork);

    expect(database.updates).toHaveLength(0);
    act(() => mounted.root.unmount());
  });

  it("odebere právě zvolený řádek pro aktivního uživatele", async () => {
    const mounted = await mount();
    act(() => {
      mounted.current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "1",
      });
      mounted.current().addEntry({
        type: "product",
        label: "Sýr",
        offerId: "2",
      });
    });

    const removedKey = mounted.current().entries[0]!.listKey;
    const remainingKey = mounted.current().entries[1]!.listKey;
    act(() => mounted.current().removeEntry(removedKey));
    await act(flushAsyncWork);

    expect(mounted.current().entries.map((entry) => entry.listKey)).toEqual([
      remainingKey,
    ]);
    expect(database.deletes).toEqual([
      {
        filters: [
          ["list_key", removedKey],
          ["user_id", "user-1"],
        ],
      },
    ]);
    act(() => mounted.root.unmount());
  });

  it("při selhání DELETE vrátí položku a úspěšný retry ji odebere", async () => {
    const mounted = await mount();
    act(() =>
      mounted.current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "1",
      }),
    );
    await act(flushAsyncWork);
    const listKey = mounted.current().entries[0]!.listKey;
    database.deleteError = {
      code: "42501",
      message: "permission denied for table user_shopping_list",
    };

    act(() => mounted.current().removeEntry(listKey));
    await act(flushAsyncWork);
    expect(mounted.current().entries.map((entry) => entry.listKey)).toEqual([
      listKey,
    ]);
    expect(mounted.current().syncIssue).toMatchObject({
      operation: "delete",
      listKey,
      code: "42501",
    });

    database.deleteError = null;
    act(() => mounted.current().retryShoppingSync());
    await act(flushAsyncWork);
    expect(mounted.current().entries).toEqual([]);
    expect(mounted.current().syncIssue).toBeNull();
    expect(database.deletes).toHaveLength(2);
    act(() => mounted.root.unmount());
  });

  it("při selhání INSERTu zachová lokální stav a vypíše strukturovanou chybu", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    database.insertError = {
      code: "42501",
      message: "new row violates row-level security policy",
      details: "Denied by policy",
      hint: "Check authenticated session",
      name: "PostgrestError",
      cause: { message: "HTTP request failed", status: 401 },
    };
    const mounted = await mount();

    act(() =>
      mounted.current().addEntry({
        type: "product",
        label: "Máslo",
        offerId: "1",
      }),
    );
    const listKey = mounted.current().entries[0]!.listKey;
    await act(flushAsyncWork);

    expect(mounted.current().entries).toHaveLength(0);
    expect(JSON.parse(stored.get("setrik_shopping_list_v1")!)).toEqual([]);
    expect(mounted.current().syncIssue).toMatchObject({
      operation: "insert",
      listKey,
      code: "42501",
      status: 401,
      statusCode: 401,
      name: "PostgrestError",
      cause: { message: "HTTP request failed", status: 401 },
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[setrik-shopping-sync] Supabase operation failed",
      expect.objectContaining({
        operation: "insert",
        listKey,
        code: "42501",
        message: "new row violates row-level security policy",
        details: "Denied by policy",
        hint: "Check authenticated session",
        status: 401,
        statusCode: 401,
        name: "PostgrestError",
      }),
    );
    database.insertError = null;
    act(() => mounted.current().retryShoppingSync());
    await act(flushAsyncWork);
    expect(mounted.current().entries).toHaveLength(1);
    expect(mounted.current().syncIssue).toBeNull();
    expect(database.inserts).toHaveLength(2);
    act(() => mounted.root.unmount());
  });

  it("při selhání SELECTu použije LocalStorage a chybu nezamlčí", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    stored.set(
      "setrik_shopping_list_v1",
      JSON.stringify([
        {
          listKey: "p:9",
          type: "product",
          label: "Sýr",
          offerId: "9",
          quantity: 2,
        },
      ]),
    );
    database.selectError = {
      code: "42P01",
      message: 'relation "user_shopping_list" does not exist',
      details: null,
      hint: null,
    };

    const mounted = await mount();

    expect(mounted.current().entries[0]).toMatchObject({
      listKey: "p:9",
      quantity: 2,
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[setrik-shopping-sync] Supabase operation failed",
      expect.objectContaining({
        operation: "select",
        code: "42P01",
      }),
    );
    expect(mounted.current().loading).toBe(false);
    act(() => mounted.root.unmount());
  });

  it("konsolidovaná migrace neobsahuje category sloupec", () => {
    const sql = readFileSync(
      new URL("../../sql/035_user_shopping_list_consolidated.sql", import.meta.url),
      "utf8",
    );

    expect(sql).not.toMatch(/\bcategory\s+text\b/i);
    expect(sql).not.toContain("user_shopping_list.category");
  });
});
