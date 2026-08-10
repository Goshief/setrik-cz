import { getSupabaseAdmin } from "./supabaseAdmin";
import { formatSupabaseError } from "./formatSupabaseError";
import { buildIdempotencyKey, stableWriteHash } from "@/lib/writeIdempotency";

export type Cart = {
  id: string;
  session_id: string;
  created_at: string;
  updated_at: string;
};

export type CartItem = {
  id: string;
  cart_id: string;
  raw_query: string;
  quantity: number;
  must_buy: boolean;
  max_wait_days: number | null;
  created_at: string;
};

export type PersistedCartItemInput = {
  raw_query: string;
  quantity?: number;
  must_buy?: boolean;
  max_wait_days?: number | null;
};

export async function createCart(sessionId: string): Promise<Cart> {
  const supabase = getSupabaseAdmin();
  const idempotencyKey = buildIdempotencyKey("cart:create", { sessionId });
  const upsert = await supabase
    .from("carts")
    .upsert({ session_id: sessionId, idempotency_key: idempotencyKey }, { onConflict: "session_id" })
    .select()
    .single();

  if (!upsert.error && upsert.data) return upsert.data as Cart;

  const existing = await getCartBySession(sessionId);
  if (existing) return existing;

  const { data, error } = await supabase
    .from("carts")
    .insert({ session_id: sessionId })
    .select()
    .single();

  if (error) throw new Error(formatSupabaseError(error));
  return data as Cart;
}

export async function getCartBySession(sessionId: string): Promise<Cart | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("carts")
    .select("*")
    .eq("session_id", sessionId)
    .maybeSingle();

  if (error) throw new Error(formatSupabaseError(error));
  return data as Cart | null;
}

export async function addCartItem(
  cartId: string,
  rawQuery: string,
  quantity: number = 1,
  mustBuy: boolean = false,
  maxWaitDays?: number
): Promise<CartItem> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("cart_items")
    .insert({
      cart_id: cartId,
      raw_query: rawQuery,
      quantity,
      must_buy: mustBuy,
      max_wait_days: maxWaitDays || null,
    })
    .select()
    .single();

  if (error) throw new Error(formatSupabaseError(error));
  return data as CartItem;
}

export async function getCartItems(cartId: string): Promise<CartItem[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("cart_items")
    .select("*")
    .eq("cart_id", cartId)
    .order("created_at");

  if (error) throw new Error(formatSupabaseError(error));
  return data as CartItem[];
}

export async function updateCartItem(
  itemId: string,
  updates: Partial<Pick<CartItem, "raw_query" | "quantity" | "must_buy" | "max_wait_days">>
): Promise<CartItem> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("cart_items")
    .update(updates)
    .eq("id", itemId)
    .select()
    .single();

  if (error) throw new Error(formatSupabaseError(error));
  return data as CartItem;
}

export async function deleteCartItem(itemId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("cart_items")
    .delete()
    .eq("id", itemId);

  if (error) throw new Error(formatSupabaseError(error));
}

export async function ensureCartForSession(sessionId: string): Promise<Cart> {
  return createCart(sessionId);
}

function normalizeCartItemsForPersistence(items: PersistedCartItemInput[]) {
  return items
    .map((item) => {
      const rawQuery = String(item.raw_query ?? "").trim();
      const quantity = Number(item.quantity ?? 1);
      const maxWaitDays =
        item.max_wait_days == null || !Number.isFinite(Number(item.max_wait_days))
          ? null
          : Math.max(0, Math.round(Number(item.max_wait_days)));
      return {
        raw_query: rawQuery,
        quantity: Number.isFinite(quantity) && quantity > 0 ? Math.round(quantity) : 1,
        must_buy: Boolean(item.must_buy),
        max_wait_days: maxWaitDays,
      };
    })
    .filter((item) => item.raw_query !== "")
    .sort((left, right) =>
      `${left.raw_query}|${left.quantity}|${left.must_buy}|${left.max_wait_days ?? ""}`.localeCompare(
        `${right.raw_query}|${right.quantity}|${right.must_buy}|${right.max_wait_days ?? ""}`,
        "cs",
      ),
    );
}

function cartItemsSignature(items: PersistedCartItemInput[] | CartItem[]): string {
  return stableWriteHash(
    items.map((item) => ({
      raw_query: item.raw_query,
      quantity: item.quantity,
      must_buy: item.must_buy,
      max_wait_days: item.max_wait_days ?? null,
    })).sort((left, right) =>
      `${left.raw_query}|${left.quantity}|${left.must_buy}|${left.max_wait_days ?? ""}`.localeCompare(
        `${right.raw_query}|${right.quantity}|${right.must_buy}|${right.max_wait_days ?? ""}`,
        "cs",
      ),
    ),
  );
}

export async function replaceCartItems(
  cartId: string,
  items: PersistedCartItemInput[],
): Promise<CartItem[]> {
  const supabase = getSupabaseAdmin();
  const normalized = normalizeCartItemsForPersistence(items);
  const current = await getCartItems(cartId);
  if (cartItemsSignature(current) === cartItemsSignature(normalized)) {
    return current;
  }

  const { error: deleteError } = await supabase
    .from("cart_items")
    .delete()
    .eq("cart_id", cartId);

  if (deleteError) {
    throw new Error(formatSupabaseError(deleteError));
  }

  if (normalized.length > 0) {
    const { error: insertError } = await supabase.from("cart_items").insert(
      normalized.map((item) => ({
        cart_id: cartId,
        ...item,
      })),
    );

    if (insertError) {
      throw new Error(formatSupabaseError(insertError));
    }
  }

  const { error: touchError } = await supabase
    .from("carts")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", cartId);

  if (touchError) {
    throw new Error(formatSupabaseError(touchError));
  }

  return getCartItems(cartId);
}
