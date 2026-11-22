import { describe, expect, it } from "vitest";
import { filterAdminAccounts, summarizeAdminAccounts, toAdminAccount } from "./adminAccounts";

const pending = toAdminAccount({
  id: "pending",
  email: "Buyer@example.test",
  created_at: "2026-11-20T12:00:00Z",
});
const confirmed = toAdminAccount({
  id: "confirmed",
  email: "Other@example.test",
  created_at: "2026-11-01T12:00:00Z",
  email_confirmed_at: "2026-11-18T12:00:00Z",
  last_sign_in_at: "2026-11-19T12:00:00Z",
});
const noEmail = toAdminAccount({ id: "phone", created_at: "2026-11-01T12:00:00Z" });

describe("admin accounts", () => {
  it("maps only the fields shown in the overview", () => {
    const user = { id: "phone", created_at: noEmail.registeredAt, phone: "private" };
    expect(toAdminAccount(user)).toEqual({
      id: "phone", email: null, registeredAt: noEmail.registeredAt,
      confirmedAt: null, lastSignInAt: null,
    });
  });

  it("searches email without case sensitivity and filters unconfirmed addresses", () => {
    expect(filterAdminAccounts([pending, confirmed, noEmail], " BUYER ", false)).toEqual([pending]);
    expect(filterAdminAccounts([pending, confirmed, noEmail], "", true)).toEqual([pending]);
    expect(filterAdminAccounts([pending, confirmed, noEmail], "other", true)).toEqual([]);
  });

  it("counts registrations and confirmations by their own dates", () => {
    const now = Date.parse("2026-11-22T12:00:00Z");
    expect(summarizeAdminAccounts([pending, confirmed], 7, now)).toEqual({ registrations: 1, confirmations: 1 });
    expect(summarizeAdminAccounts([pending, confirmed], 30, now)).toEqual({ registrations: 2, confirmations: 1 });
  });
});
