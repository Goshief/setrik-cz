import { describe, expect, it } from "vitest";
import { hasSupabaseBrowserSessionCookie } from "./sessionCookie";

function requestWithCookie(cookie: string | null): Request {
  const headers = new Headers();
  if (cookie != null) headers.set("cookie", cookie);
  return new Request("https://setrik.cz/admin", { headers });
}

describe("hasSupabaseBrowserSessionCookie", () => {
  it("detects the Supabase SSR session cookie and chunked variants", () => {
    expect(
      hasSupabaseBrowserSessionCookie(
        requestWithCookie("sb-qeemacnpokbklmmyidet-auth-token=abc"),
      ),
    ).toBe(true);
    expect(
      hasSupabaseBrowserSessionCookie(
        requestWithCookie("other=1; sb-abc-auth-token.0=chunk"),
      ),
    ).toBe(true);
  });

  it("fails closed when the session cookie is missing", () => {
    expect(hasSupabaseBrowserSessionCookie(requestWithCookie(null))).toBe(false);
    expect(hasSupabaseBrowserSessionCookie(requestWithCookie("theme=dark"))).toBe(
      false,
    );
  });
});
