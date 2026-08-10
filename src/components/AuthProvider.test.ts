import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authClient = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(),
  listener: null as ((event: string, session: Session | null) => void) | null,
  unsubscribe: vi.fn(),
}));

vi.mock("@/lib/supabaseClient", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/supabase/browser", () => ({
  createBrowserSupabaseClient: () => ({
    auth: {
      getSession: authClient.getSession,
      onAuthStateChange: authClient.onAuthStateChange,
      signOut: authClient.signOut,
    },
  }),
}));

import { AuthProvider, useAuth } from "./AuthProvider";

function sessionFor(userId: string): Session {
  return { user: { id: userId } } as Session;
}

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

describe("AuthProvider session recovery", () => {
  beforeEach(() => {
    authClient.listener = null;
    authClient.unsubscribe.mockReset();
    authClient.signOut.mockReset();
    authClient.getSession.mockReset();
    authClient.onAuthStateChange.mockReset();
    authClient.onAuthStateChange.mockImplementation((listener) => {
      authClient.listener = listener;
      return { data: { subscription: { unsubscribe: authClient.unsubscribe } } };
    });
    vi.stubGlobal("window", { event: undefined });
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function mount() {
    const observe = vi.fn<(value: ReturnType<typeof useAuth>) => void>();
    function Consumer() {
      observe(useAuth());
      return null;
    }
    const root = createRoot(createTestContainer());
    await act(async () => {
      root.render(
        createElement(AuthProvider, null, createElement(Consumer)),
      );
      await flushAsyncWork();
    });
    return { root, current: () => observe.mock.lastCall![0] };
  }

  it("načte počáteční session", async () => {
    authClient.getSession.mockResolvedValue({
      data: { session: sessionFor("user-initial") },
    });

    const mounted = await mount();

    expect(mounted.current().loading).toBe(false);
    expect(mounted.current().session?.user.id).toBe("user-initial");
    expect(mounted.current().user).toBe(mounted.current().session?.user);
    act(() => mounted.root.unmount());
  });

  it("propíše přihlášení i odhlášení bez remountu", async () => {
    authClient.getSession.mockResolvedValue({ data: { session: null } });
    const mounted = await mount();

    act(() => authClient.listener?.("SIGNED_IN", sessionFor("user-live")));
    expect(mounted.current().session?.user.id).toBe("user-live");
    expect(mounted.current().user?.id).toBe("user-live");

    act(() => authClient.listener?.("SIGNED_OUT", null));
    expect(mounted.current().session).toBeNull();
    expect(mounted.current().user).toBeNull();
    act(() => mounted.root.unmount());
  });

  it("nedovolí opožděnému getSession přepsat novější auth událost na null", async () => {
    let resolveInitial!: (value: { data: { session: Session | null } }) => void;
    authClient.getSession.mockReturnValue(
      new Promise((resolve) => {
        resolveInitial = resolve;
      }),
    );

    const mounted = await mount();
    act(() => authClient.listener?.("SIGNED_IN", sessionFor("user-newer")));
    await act(async () => {
      resolveInitial({ data: { session: null } });
      await flushAsyncWork();
    });

    expect(mounted.current().session?.user.id).toBe("user-newer");
    act(() => mounted.root.unmount());
  });
});
