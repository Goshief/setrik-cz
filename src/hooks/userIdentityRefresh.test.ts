// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBeans } from "./useBeans";
import { useWatchlist } from "@/components/prehled/useWatchlist";
import { BEANS_REFRESH_EVENT } from "@/lib/beansEvents";

const state = vi.hoisted(() => ({
  auth: { loading: false, session: { user: { id: "user-a" } } },
  rpc: vi.fn(), beansRead: vi.fn(), watchlistRead: vi.fn(), insert: vi.fn(),
}));
vi.mock("@/components/AuthProvider", () => ({ useAuthOptional: () => state.auth }));
vi.mock("@/lib/supabaseClient", () => ({ isSupabaseConfigured: () => true }));
vi.mock("@/lib/watchlistStorage", () => ({
  getWatchlistIds: () => ["milk"], setWatchlistIds: vi.fn(), WATCHLIST_STORAGE_KEY: "watchlist",
}));
vi.mock("@/lib/supabase/browser", () => ({
  createBrowserSupabaseClient: () => ({
    rpc: state.rpc,
    from: (table: string) => table === "user_beans"
      ? { select: () => ({ eq: (field: string, id: string) => ({ maybeSingle: () => state.beansRead(field, id) }) }) }
      : { select: state.watchlistRead, insert: state.insert },
  }),
}));

let container: HTMLDivElement;
let root: Root;
function Snapshot() {
  const beans = useBeans();
  const watchlist = useWatchlist();
  return createElement("p", null, `${beans.beans} / ${watchlist.count}`);
}
async function render() {
  await act(async () => root.render(createElement(Snapshot)));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  state.auth = { loading: false, session: { user: { id: "user-a" } } };
  state.rpc.mockResolvedValue({ data: null, error: null });
  state.beansRead.mockResolvedValue({ data: { total_beans: 7 }, error: null });
  state.watchlistRead.mockResolvedValue({ data: [], error: null });
  state.insert.mockResolvedValue({ error: null });
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe("account identity dependencies", () => {
  it("does not reload beans or sync the watchlist for a refreshed session of the same account", async () => {
    await render();
    expect(state.rpc).toHaveBeenCalledTimes(1);
    expect(state.watchlistRead).toHaveBeenCalledTimes(1);
    expect(state.insert).toHaveBeenCalledTimes(1);
    state.auth = { loading: false, session: { user: { id: "user-a" } } };
    await render();
    expect(state.rpc).toHaveBeenCalledTimes(1);
    expect(state.beansRead).toHaveBeenCalledTimes(1);
    expect(state.watchlistRead).toHaveBeenCalledTimes(1);
    expect(state.insert).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe("7 / 1");

    state.auth = { loading: false, session: { user: { id: "user-b" } } };
    await render();
    expect(state.rpc).toHaveBeenCalledTimes(2);
    expect(state.beansRead).toHaveBeenLastCalledWith("user_id", "user-b");
    expect(state.watchlistRead).toHaveBeenCalledTimes(2);
    expect(state.insert).toHaveBeenLastCalledWith({ user_id: "user-b", product_key: "milk" });
  });

  it("still reloads beans on an explicit refresh event", async () => {
    await render();
    await act(async () => window.dispatchEvent(new Event(BEANS_REFRESH_EVENT)));
    expect(state.rpc).toHaveBeenCalledTimes(2);
    expect(state.watchlistRead).toHaveBeenCalledTimes(1);
  });
});
