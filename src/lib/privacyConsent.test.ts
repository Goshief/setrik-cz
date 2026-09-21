import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PRIVACY_CONSENT_EVENT,
  PRIVACY_CONSENT_KEY,
  allowsOptionalAnalytics,
  readPrivacyChoice,
  savePrivacyChoice,
} from "./privacyConsent";

afterEach(() => vi.unstubAllGlobals());

describe("optional analytics consent", () => {
  function browser() {
    const values = new Map<string, string>();
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
      dispatchEvent,
    });
    vi.stubGlobal("navigator", { doNotTrack: "0", globalPrivacyControl: false });
    return { values, dispatchEvent };
  }

  it("defaults to disabled without a prior choice", () => {
    browser();
    expect(readPrivacyChoice()).toBeNull();
    expect(allowsOptionalAnalytics()).toBe(false);
  });

  it("allows opt-in and disables telemetry immediately after withdrawal", () => {
    const { values, dispatchEvent } = browser();
    expect(savePrivacyChoice("accepted")).toBe(true);
    expect(values.get(PRIVACY_CONSENT_KEY)).toBe("accepted");
    expect(allowsOptionalAnalytics()).toBe(true);
    expect(savePrivacyChoice("rejected")).toBe(true);
    expect(allowsOptionalAnalytics()).toBe(false);
    expect(dispatchEvent).toHaveBeenCalledTimes(2);
    expect(dispatchEvent.mock.calls[0][0].type).toBe(PRIVACY_CONSENT_EVENT);
  });

  it("honors global privacy control even after opt-in", () => {
    browser();
    savePrivacyChoice("accepted");
    vi.stubGlobal("navigator", { globalPrivacyControl: true });
    expect(allowsOptionalAnalytics()).toBe(false);
  });

  it("fails closed when storage cannot be read or written", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => { throw new Error("blocked"); },
        setItem: () => { throw new Error("blocked"); },
      },
      dispatchEvent: vi.fn(),
    });
    expect(readPrivacyChoice()).toBeNull();
    expect(savePrivacyChoice("accepted")).toBe(false);
    expect(allowsOptionalAnalytics()).toBe(false);
  });
});
