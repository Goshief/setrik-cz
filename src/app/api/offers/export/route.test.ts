import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("Emergency export lockdown", () => {
  it("disables CSV for everyone without querying any database", async () => {
    const response = await GET();
    expect(response.status).toBe(410);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("csv");
  });
});
