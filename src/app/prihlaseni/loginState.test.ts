import { describe, expect, it } from "vitest";
import { AUTH_UNAVAILABLE, authFailureMessage, authNeedsServerFallback, registrationValidationMessage, safeLoginDestination } from "./loginState";

describe("login state", () => {
  it.each([0, 402, 502, 503])("shows an outage for status %s", (status) => {
    expect(authFailureMessage({ status })).toBe(AUTH_UNAVAILABLE);
    expect(authFailureMessage({ status }, "signup")).toBe(AUTH_UNAVAILABLE);
  });

  it("uses the server fallback for network errors only", () => {
    expect(authNeedsServerFallback(new TypeError("Failed to fetch"))).toBe(true);
    expect(authNeedsServerFallback({ status: 0 })).toBe(true);
    expect(authNeedsServerFallback({ status: 402 })).toBe(false);
    expect(authNeedsServerFallback({ code: "invalid_credentials" })).toBe(false);
  });

  it("distinguishes credentials, confirmation and rate limits", () => {
    expect(authFailureMessage({ code: "invalid_credentials" })).toBe("E-mail nebo heslo není správné.");
    expect(authFailureMessage({ status: 400, message: "Email not confirmed" })).toContain("potvrďte");
    expect(authFailureMessage({ status: 429 })).toContain("Příliš mnoho pokusů");
  });

  it("preserves local destinations and rejects other destinations", () => {
    expect(safeLoginDestination("/admin?sekce=letaky")).toBe("/admin?sekce=letaky");
    expect(safeLoginDestination(null)).toBe("/hledani");
    expect(safeLoginDestination("//example.com")).toBe("/hledani");
    expect(safeLoginDestination("/\\example.com")).toBe("/hledani");
  });
});

describe("registration validation", () => {
  it("rejects a short password", () => {
    expect(registrationValidationMessage("short", "short")).toContain("6 znaků");
  });

  it("rejects a mismatched confirmation", () => {
    expect(registrationValidationMessage("test-password", "different")).toContain("neshodují");
  });

  it("accepts matching passwords", () => {
    expect(registrationValidationMessage("test-password", "test-password")).toBeNull();
  });
});
