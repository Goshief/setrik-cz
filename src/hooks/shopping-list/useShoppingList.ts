"use client";

import { completeBeansTask } from "@/lib/completeBeansTask";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuthOptional } from "@/components/AuthProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  mergeShoppingEntriesPreferLocal,
  setShoppingListToStorage,
  SHOPPING_LIST_STORAGE_KEY,
} from "@/lib/shoppingListStorage";
import {
  cleanManualItemLabel,
  makeListKey,
  normalizeManualItemName,
  parseShoppingQuantityInput,
  shoppingEntriesHaveSameIdentity,
  shoppingListEntryMatchPolicy,
  shoppingListKeyForOffer,
  type ShoppingListEntry,
} from "@/lib/shoppingListTypes";
import {
  normalizeOfferMatchPolicy,
  type OfferMatchPolicy,
} from "@/lib/offerMatchPolicy";
import type { OfferRow } from "@/lib/offerDisplay";
import { stableOfferIdString } from "@/lib/offerId";
import { displayNameFromOffer } from "@/domain/offers/normalizeName";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { buildOfferSlug, offerDetailPath } from "@/lib/offerSlug";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { ShoppingSyncNotice } from "@/components/ShoppingSyncNotice";

import { authenticatedUserId, errorRecord, logShoppingSyncError, shoppingSyncErrorFields, supabaseResponseData, type ShoppingSyncIssue, type ShoppingSyncTask } from "./syncErrors";
import { shoppingListMatchPolicyPayload, sameShoppingListMatchPolicy } from "./matchPolicy";
import { shoppingListInsertPayload, getEntriesFromStorage, rowToEntry } from "./storage";

const QUANTITY_SYNC_MAX_ATTEMPTS = 2;

function useShoppingListState() {
  const auth = useAuthOptional();
  const [entries, setEntries] = useState<ShoppingListEntry[]>([]);
  const entriesRef = useRef<ShoppingListEntry[]>([]);
  entriesRef.current = entries;
  const shoppingSyncQueue = useRef<Promise<void>>(Promise.resolve());
  const failedShoppingSyncTasks = useRef(new Map<string, ShoppingSyncTask>());
  const pendingShoppingSyncCount = useRef(0);
  const [syncIssue, setSyncIssue] = useState<ShoppingSyncIssue | null>(null);
  const [syncPending, setSyncPending] = useState(false);
  const [initialSyncLoading, setInitialSyncLoading] = useState(false);

  const authLoading = auth?.loading ?? false;
  const userId = auth?.user?.id;
  const currentUserId = useRef<string | undefined>(userId);
  currentUserId.current = userId;

  const enqueueShoppingSync = useCallback((task: ShoppingSyncTask) => {
      const execute = async () => {
        pendingShoppingSyncCount.current += 1;
        setSyncPending(true);
        try {
          await task.run();
          for (const [key, failedTask] of failedShoppingSyncTasks.current) {
            if (failedTask === task) failedShoppingSyncTasks.current.delete(key);
          }
          setSyncIssue((current) =>
            current &&
            !failedShoppingSyncTasks.current.has(
              `${current.operation}:${current.listKey}`,
            )
              ? null
              : current,
          );
        } catch (error) {
          task.rollback?.();
          const issue = shoppingSyncErrorFields(
            task.operation,
            task.listKey,
            error,
          );
          failedShoppingSyncTasks.current.set(
            `${issue.operation}:${issue.listKey}`,
            task,
          );
          setSyncIssue(issue);
          logShoppingSyncError(task.operation, task.listKey, error);
        } finally {
          pendingShoppingSyncCount.current = Math.max(
            0,
            pendingShoppingSyncCount.current - 1,
          );
          setSyncPending(pendingShoppingSyncCount.current > 0);
        }
      };
      shoppingSyncQueue.current = shoppingSyncQueue.current
        .then(execute, execute);
    }, []);

  const retryShoppingSync = useCallback(() => {
    if (!syncIssue) return;
    const taskKey = `${syncIssue.operation}:${syncIssue.listKey}`;
    const task = failedShoppingSyncTasks.current.get(taskKey);
    if (!task) return;
    task.reapply?.();
    enqueueShoppingSync(task);
  }, [enqueueShoppingSync, syncIssue]);

  const dismissShoppingSyncIssue = useCallback(() => setSyncIssue(null), []);

  useEffect(() => {
    if (authLoading) {
      setInitialSyncLoading(true);
      setEntries(getEntriesFromStorage());
      return;
    }

    if (!isSupabaseConfigured() || !userId) {
      setInitialSyncLoading(false);
      setEntries(getEntriesFromStorage());
      const onStorage = (e: StorageEvent) => {
        if (e.key === SHOPPING_LIST_STORAGE_KEY || e.key === null) {
          setEntries(getEntriesFromStorage());
        }
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }

    let cancelled = false;
    setInitialSyncLoading(true);
    const initialTask: ShoppingSyncTask = {
      operation: "initial_sync",
      listKey: "*",
      run: async () => {
        const supabase = createBrowserSupabaseClient();
        const verifiedUserId = await authenticatedUserId(supabase, userId);
        let data: unknown[] | null;
        try {
          data = supabaseResponseData(
            await supabase
              .from("user_shopping_list")
              .select(
                "list_key, entry_type, label, offer_id, store_id, name_hint, quantity, match_mode, allow_different_brand, allow_different_package",
              ),
          ) as unknown[] | null;
        } catch (error) {
          throw { ...errorRecord(error), operation: "select" };
        }
        const remote = (data ?? [])
          .map((r) => rowToEntry(r as Parameters<typeof rowToEntry>[0]))
          .filter((entry): entry is ShoppingListEntry => entry !== null);
        const local = getEntriesFromStorage();
        const merged = mergeShoppingEntriesPreferLocal(remote, local);
        for (const e of merged) {
          const remoteEntry = remote.find((x) => x.listKey === e.listKey);
          if (!remoteEntry) {
            try {
              supabaseResponseData(
                await supabase
                  .from("user_shopping_list")
                  .upsert(shoppingListInsertPayload(verifiedUserId, e), {
                    onConflict: "user_id,list_key",
                  }),
              );
            } catch (error) {
              throw {
                ...errorRecord(error),
                operation: "merge_insert",
                listKey: e.listKey,
              };
            }
          } else if (
            remoteEntry.quantity !== e.quantity ||
            !sameShoppingListMatchPolicy(remoteEntry, e)
          ) {
            const values: Record<string, unknown> = {};
            if (remoteEntry.quantity !== e.quantity) {
              values.quantity = e.quantity;
            }
            if (!sameShoppingListMatchPolicy(remoteEntry, e)) {
              Object.assign(values, shoppingListMatchPolicyPayload(e));
            }
            try {
              supabaseResponseData(
                await supabase
                  .from("user_shopping_list")
                  .update(values)
                  .eq("list_key", e.listKey)
                  .eq("user_id", verifiedUserId),
              );
            } catch (error) {
              throw {
                ...errorRecord(error),
                operation: "merge_update",
                listKey: e.listKey,
              };
            }
          }
        }
        setShoppingListToStorage(merged);
        if (!cancelled) setEntries(merged);
      },
      rollback: () => {
        if (!cancelled) setEntries(getEntriesFromStorage());
      },
    };
    enqueueShoppingSync({
      ...initialTask,
      run: async () => {
        try {
          await initialTask.run();
        } finally {
          if (!cancelled) setInitialSyncLoading(false);
        }
      },
    });

    return () => {
      cancelled = true;
    };
  }, [userId, authLoading, enqueueShoppingSync]);

  const addEntry = useCallback(
    (partial: Omit<ShoppingListEntry, "listKey" | "quantity">) => {
      const listKey = makeListKey(partial);
      if (!listKey) return;
      const entry: ShoppingListEntry = { ...partial, listKey, quantity: 1 };

      setEntries((prev) => {
        if (
          prev.some(
            (item) =>
              item.listKey === listKey ||
              shoppingEntriesHaveSameIdentity(item, entry),
          )
        ) {
          return prev;
        }
        const next = [...prev, entry];
        setShoppingListToStorage(next);

        if (isSupabaseConfigured() && userId) {
          const rollback = () => {
            setEntries((current) => {
              const restored = current.filter(
                (item) => item.listKey !== entry.listKey,
              );
              setShoppingListToStorage(restored);
              return restored;
            });
          };
          const reapply = () => {
            setEntries((current) => {
              if (current.some((item) => item.listKey === entry.listKey)) {
                return current;
              }
              const restored = [...current, entry];
              setShoppingListToStorage(restored);
              return restored;
            });
          };
          enqueueShoppingSync({
            operation: "insert",
            listKey: entry.listKey,
            run: async () => {
              const supabase = createBrowserSupabaseClient();
              const verifiedUserId = await authenticatedUserId(supabase, userId);
              supabaseResponseData(
                await supabase
                  .from("user_shopping_list")
                  .upsert(shoppingListInsertPayload(verifiedUserId, entry), {
                    onConflict: "user_id,list_key",
                  }),
              );
              void completeBeansTask("shopping_add");
            },
            rollback,
            reapply,
          });
        }
        return next;
      });
    },
    [enqueueShoppingSync, userId],
  );

  const syncQuantity = useCallback(
    (listKey: string, previousQuantity: number, nextQuantity: number) => {
      const configured = isSupabaseConfigured();
      const userIdForUpdate = currentUserId.current;
      if (!configured || !userIdForUpdate) return;
      const setLocalQuantity = (from: number, to: number) => {
        setEntries((current) => {
          const next = current.map((entry) =>
            entry.listKey === listKey && entry.quantity === from
              ? { ...entry, quantity: to }
              : entry,
          );
          setShoppingListToStorage(next);
          return next;
        });
      };
      enqueueShoppingSync({
        operation: "update",
        listKey,
        run: async () => {
          let updateError: unknown | null = null;
          for (
            let attempt = 1;
            attempt <= QUANTITY_SYNC_MAX_ATTEMPTS;
            attempt++
          ) {
            const supabase = createBrowserSupabaseClient();
            const verifiedUserId = await authenticatedUserId(
              supabase,
              userIdForUpdate,
            );
            try {
              const data = supabaseResponseData(
                await supabase
                  .from("user_shopping_list")
                  .update({ quantity: nextQuantity })
                  .eq("list_key", listKey)
                  .eq("user_id", verifiedUserId)
                  .select("list_key, quantity")
                  .maybeSingle(),
              );
              updateError =
                data == null
                  ? {
                      code: "SHOPPING_LIST_UPDATE_NO_ROW",
                      message:
                        "Quantity UPDATE did not match a shopping-list row",
                      details: `list_key=${listKey}`,
                      hint: "Verify that the row was inserted for the active user session",
                    }
                  : null;
            } catch (error) {
              updateError = error;
            }
            if (updateError == null) return;
          }
          throw updateError;
        },
        rollback: () => setLocalQuantity(nextQuantity, previousQuantity),
        reapply: () => setLocalQuantity(previousQuantity, nextQuantity),
      });
    },
    [enqueueShoppingSync],
  );

  const setQuantity = useCallback(
    (listKey: string, quantity: number) => {
      const normalized = parseShoppingQuantityInput(quantity);
      if (normalized == null) return;
      setEntries((prev) => {
        let changed = false;
        let previousQuantity: number | null = null;
        const next = prev.map((entry) => {
          if (entry.listKey !== listKey || entry.quantity === normalized) {
            return entry;
          }
          changed = true;
          previousQuantity = entry.quantity;
          return { ...entry, quantity: normalized };
        });
        if (!changed || previousQuantity == null) return prev;
        setShoppingListToStorage(next);
        syncQuantity(listKey, previousQuantity, normalized);
        return next;
      });
    },
    [syncQuantity],
  );

  const incrementQuantity = useCallback(
    (listKey: string) => {
      setEntries((prev) => {
        let previousQuantity: number | null = null;
        let updatedQuantity: number | null = null;
        const next = prev.map((entry) => {
          if (entry.listKey !== listKey) return entry;
          previousQuantity = entry.quantity;
          updatedQuantity = entry.quantity + 1;
          return { ...entry, quantity: updatedQuantity };
        });
        if (previousQuantity == null || updatedQuantity == null) return prev;
        setShoppingListToStorage(next);
        syncQuantity(listKey, previousQuantity, updatedQuantity);
        return next;
      });
    },
    [syncQuantity],
  );

  const decrementQuantity = useCallback(
    (listKey: string) => {
      setEntries((prev) => {
        let previousQuantity: number | null = null;
        let updatedQuantity: number | null = null;
        const next = prev.map((entry) => {
          if (entry.listKey !== listKey || entry.quantity <= 1) return entry;
          previousQuantity = entry.quantity;
          updatedQuantity = entry.quantity - 1;
          return { ...entry, quantity: updatedQuantity };
        });
        if (previousQuantity == null || updatedQuantity == null) return prev;
        setShoppingListToStorage(next);
        syncQuantity(listKey, previousQuantity, updatedQuantity);
        return next;
      });
    },
    [syncQuantity],
  );

  const removeEntry = useCallback(
    (listKey: string) => {
      setEntries((prev) => {
        const removedIndex = prev.findIndex((x) => x.listKey === listKey);
        const removedEntry = removedIndex >= 0 ? prev[removedIndex] : null;
        if (!removedEntry) return prev;
        const next = prev.filter((x) => x.listKey !== listKey);
        setShoppingListToStorage(next);
        if (isSupabaseConfigured() && userId) {
          const rollback = () => {
            setEntries((current) => {
              if (current.some((item) => item.listKey === listKey)) {
                return current;
              }
              const restored = [...current];
              restored.splice(
                Math.min(removedIndex, restored.length),
                0,
                removedEntry,
              );
              setShoppingListToStorage(restored);
              return restored;
            });
          };
          const reapply = () => {
            setEntries((current) => {
              const restored = current.filter(
                (item) => item.listKey !== listKey,
              );
              setShoppingListToStorage(restored);
              return restored;
            });
          };
          enqueueShoppingSync({
            operation: "delete",
            listKey,
            run: async () => {
              const supabase = createBrowserSupabaseClient();
              const verifiedUserId = await authenticatedUserId(supabase, userId);
              supabaseResponseData(
                await supabase
                  .from("user_shopping_list")
                  .delete()
                  .eq("list_key", listKey)
                  .eq("user_id", verifiedUserId),
              );
            },
            rollback,
            reapply,
          });
        }
        return next;
      });
    },
    [enqueueShoppingSync, userId],
  );

  const addProductFromOffer = useCallback(
    (offer: OfferRow) => {
      const name = displayNameFromOffer(offer);
      const oid = stableOfferIdString(offer.id);
      if (!oid) return;
      const sid = offer.store_id != null ? String(offer.store_id) : undefined;
      const storeName = sid ? formatStoreDisplayName(sid) : undefined;
      const category = String(offer.category ?? "").trim() || undefined;
      const price = resolveOfferPrice(offer, "shopping").effectivePrice;
      const detailPath = offerDetailPath(buildOfferSlug(offer));
      const hint =
        name !== "Bez názvu"
          ? name
          : offer.extracted_name?.trim() ||
            offer.normalized_name?.trim() ||
            undefined;
      addEntry({
        type: "product",
        label: name === "Bez názvu" ? "Produkt" : name,
        offerId: oid,
        storeId: sid,
        storeName,
        nameHint: hint?.slice(0, 120),
        category,
        ...(price != null ? { price } : {}),
        detailPath,
      });
    },
    [addEntry],
  );

  const addManualEntry = useCallback(
    (rawLabel: string, rawCategory?: string): boolean => {
      const label = cleanManualItemLabel(rawLabel);
      if (!label) return false;
      const category = cleanManualItemLabel(rawCategory);
      const candidate = {
        type: "manual" as const,
        label,
        ...(category ? { category } : {}),
      };
      if (
        entriesRef.current.some((entry) =>
          shoppingEntriesHaveSameIdentity(entry, candidate),
        )
      ) {
        return true;
      }
      addEntry(candidate);
      return true;
    },
    [addEntry],
  );

  const renameManualEntry = useCallback(
    (listKey: string, rawLabel: string): boolean => {
      const label = cleanManualItemLabel(rawLabel);
      if (!label) return false;
      const current = entriesRef.current.find(
        (entry) => entry.listKey === listKey && entry.type === "manual",
      );
      if (!current) return false;
      const nextListKey = makeListKey({ ...current, label });
      if (!nextListKey) return false;
      if (
        entriesRef.current.some(
          (entry) =>
            entry.listKey !== listKey &&
            shoppingEntriesHaveSameIdentity(entry, {
              type: "manual",
              label,
            }),
        )
      ) {
        return false;
      }
      setEntries((prev) => {
        const next = prev.map((entry) =>
          entry.listKey === listKey
            ? { ...entry, listKey: nextListKey, label }
            : entry,
        );
        setShoppingListToStorage(next);
        return next;
      });
      if (isSupabaseConfigured() && userId) {
        const renamedEntry: ShoppingListEntry = {
          ...current,
          listKey: nextListKey,
          label,
        };
        const replaceLocal = (fromKey: string, replacement: ShoppingListEntry) => {
          setEntries((entriesNow) => {
            const next = entriesNow.map((entry) =>
              entry.listKey === fromKey ? replacement : entry,
            );
            setShoppingListToStorage(next);
            return next;
          });
        };
        enqueueShoppingSync({
          operation: "update",
          listKey,
          run: async () => {
            const supabase = createBrowserSupabaseClient();
            const verifiedUserId = await authenticatedUserId(supabase, userId);
            supabaseResponseData(
              await supabase
                .from("user_shopping_list")
                .update({
                  list_key: nextListKey,
                  label,
                  offer_id: `manual:${normalizeManualItemName(label)}`,
                })
                .eq("list_key", listKey)
                .eq("user_id", verifiedUserId),
            );
          },
          rollback: () => replaceLocal(nextListKey, current),
          reapply: () => replaceLocal(listKey, renamedEntry),
        });
      }
      return true;
    },
    [enqueueShoppingSync, userId],
  );

  const restoreEntry = useCallback(
    (entry: ShoppingListEntry) => {
      setEntries((prev) => {
        if (
          prev.some((item) => shoppingEntriesHaveSameIdentity(item, entry))
        ) {
          return prev;
        }
        const next = [...prev, entry];
        setShoppingListToStorage(next);
        if (isSupabaseConfigured() && userId) {
          const removeLocal = () => {
            setEntries((current) => {
              const restored = current.filter(
                (item) => item.listKey !== entry.listKey,
              );
              setShoppingListToStorage(restored);
              return restored;
            });
          };
          const addLocal = () => {
            setEntries((current) => {
              if (current.some((item) => item.listKey === entry.listKey)) {
                return current;
              }
              const restored = [...current, entry];
              setShoppingListToStorage(restored);
              return restored;
            });
          };
          enqueueShoppingSync({
            operation: "insert",
            listKey: entry.listKey,
            run: async () => {
              const supabase = createBrowserSupabaseClient();
              const verifiedUserId = await authenticatedUserId(supabase, userId);
              supabaseResponseData(
                await supabase
                  .from("user_shopping_list")
                  .upsert(shoppingListInsertPayload(verifiedUserId, entry), {
                    onConflict: "user_id,list_key",
                  }),
              );
            },
            rollback: removeLocal,
            reapply: addLocal,
          });
        }
        return next;
      });
    },
    [enqueueShoppingSync, userId],
  );

  const importEntries = useCallback(
    (incoming: ShoppingListEntry[]) => {
      setEntries((prev) => {
        const next = [...prev];
        const added: ShoppingListEntry[] = [];
        for (const entry of incoming) {
          if (
            next.some((item) => shoppingEntriesHaveSameIdentity(item, entry))
          ) {
            continue;
          }
          next.push(entry);
          added.push(entry);
        }
        if (added.length === 0) return prev;
        setShoppingListToStorage(next);
        if (isSupabaseConfigured() && userId) {
          for (const entry of added) {
            enqueueShoppingSync({
              operation: "insert",
              listKey: entry.listKey,
              run: async () => {
                const supabase = createBrowserSupabaseClient();
                const verifiedUserId = await authenticatedUserId(supabase, userId);
                supabaseResponseData(
                  await supabase
                    .from("user_shopping_list")
                    .upsert(shoppingListInsertPayload(verifiedUserId, entry), {
                      onConflict: "user_id,list_key",
                    }),
                );
              },
              rollback: () => {
                setEntries((current) => {
                  const restored = current.filter(
                    (item) => item.listKey !== entry.listKey,
                  );
                  setShoppingListToStorage(restored);
                  return restored;
                });
              },
              reapply: () => {
                setEntries((current) => {
                  if (current.some((item) => item.listKey === entry.listKey)) {
                    return current;
                  }
                  const restored = [...current, entry];
                  setShoppingListToStorage(restored);
                  return restored;
                });
              },
            });
          }
        }
        return next;
      });
    },
    [enqueueShoppingSync, userId],
  );

  const setMatchPolicy = useCallback(
    (listKey: string, requestedPolicy: OfferMatchPolicy) => {
      const nextPolicy = normalizeOfferMatchPolicy(requestedPolicy);
      setEntries((previousEntries) => {
        const current = previousEntries.find(
          (entry) => entry.listKey === listKey && entry.type === "product",
        );
        if (!current) return previousEntries;
        const previousPolicy = shoppingListEntryMatchPolicy(current);
        if (
          previousPolicy.mode === nextPolicy.mode &&
          previousPolicy.allowDifferentBrand ===
            nextPolicy.allowDifferentBrand &&
          previousPolicy.allowDifferentPackage ===
            nextPolicy.allowDifferentPackage
        ) {
          return previousEntries;
        }

        const applyPolicy = (
          entriesToChange: ShoppingListEntry[],
          expected: OfferMatchPolicy,
          replacement: OfferMatchPolicy,
        ) => {
          const next = entriesToChange.map((entry) => {
            if (entry.listKey !== listKey || entry.type !== "product") {
              return entry;
            }
            const actual = shoppingListEntryMatchPolicy(entry);
            if (
              actual.mode !== expected.mode ||
              actual.allowDifferentBrand !== expected.allowDifferentBrand ||
              actual.allowDifferentPackage !== expected.allowDifferentPackage
            ) {
              return entry;
            }
            return {
              ...entry,
              matchMode: replacement.mode,
              allowDifferentBrand: replacement.allowDifferentBrand,
              allowDifferentPackage: replacement.allowDifferentPackage,
            };
          });
          setShoppingListToStorage(next);
          return next;
        };

        const next = applyPolicy(
          previousEntries,
          previousPolicy,
          nextPolicy,
        );
        if (isSupabaseConfigured() && userId) {
          enqueueShoppingSync({
            operation: "update",
            listKey,
            run: async () => {
              const supabase = createBrowserSupabaseClient();
              const verifiedUserId = await authenticatedUserId(supabase, userId);
              const data = supabaseResponseData(
                await supabase
                  .from("user_shopping_list")
                  .update({
                    match_mode: nextPolicy.mode,
                    allow_different_brand: nextPolicy.allowDifferentBrand,
                    allow_different_package: nextPolicy.allowDifferentPackage,
                  })
                  .eq("list_key", listKey)
                  .eq("user_id", verifiedUserId)
                  .select(
                    "list_key, match_mode, allow_different_brand, allow_different_package",
                  )
                  .maybeSingle(),
              );
              if (data == null) {
                throw {
                  code: "SHOPPING_LIST_UPDATE_NO_ROW",
                  message:
                    "Match-policy UPDATE did not match a shopping-list row",
                  details: `list_key=${listKey}`,
                };
              }
            },
            rollback: () =>
              setEntries((entriesToChange) =>
                applyPolicy(entriesToChange, nextPolicy, previousPolicy),
              ),
            reapply: () =>
              setEntries((entriesToChange) =>
                applyPolicy(entriesToChange, previousPolicy, nextPolicy),
              ),
          });
        }
        return next;
      });
    },
    [enqueueShoppingSync, userId],
  );

  const previewKeyForOffer = useCallback((offer: OfferRow) => {
    return shoppingListKeyForOffer(offer);
  }, []);

  return useMemo(
    () => ({
      entries,
      count: entries.length,
      totalQuantity: entries.reduce((sum, entry) => sum + entry.quantity, 0),
      loading: authLoading || initialSyncLoading,
      syncPending,
      syncIssue,
      retryShoppingSync,
      dismissShoppingSyncIssue,
      addEntry,
      removeEntry,
      incrementQuantity,
      decrementQuantity,
      setQuantity,
      setMatchPolicy,
      addProductFromOffer,
      addManualEntry,
      renameManualEntry,
      restoreEntry,
      importEntries,
      previewKeyForOffer,
    }),
    [
      entries,
      authLoading,
      initialSyncLoading,
      syncPending,
      syncIssue,
      retryShoppingSync,
      dismissShoppingSyncIssue,
      addEntry,
      removeEntry,
      incrementQuantity,
      decrementQuantity,
      setQuantity,
      setMatchPolicy,
      addProductFromOffer,
      addManualEntry,
      renameManualEntry,
      restoreEntry,
      importEntries,
      previewKeyForOffer,
    ],
  );
}

type ShoppingListContextValue = ReturnType<typeof useShoppingListState>;

const ShoppingListContext = createContext<ShoppingListContextValue | null>(null);

export function ShoppingListProvider({ children }: { children: React.ReactNode }) {
  const value = useShoppingListState();

  return createElement(
    ShoppingListContext.Provider,
    { value },
    children,
    createElement(ShoppingSyncNotice, {
      issue: value.syncIssue,
      pending: value.syncPending,
      onRetry: value.retryShoppingSync,
      onDismiss: value.dismissShoppingSyncIssue,
    }),
  );
}

export function useShoppingList(): ShoppingListContextValue {
  const context = useContext(ShoppingListContext);
  if (!context) {
    throw new Error(
      "useShoppingList musí být použit uvnitř ShoppingListProvider",
    );
  }
  return context;
}
