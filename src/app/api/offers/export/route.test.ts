import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/admin-guard", () => ({ requireAdminApi: vi.fn(async () => ({ ok: false, response: new Response("Unauthorized", { status: 403 }) })) }));
import { GET } from "./route";
describe("CSV export", () => {
  it("never reads or exports offers without an admin session", async () => {
    const response = await GET(new Request("https://setrik.cz/api/offers/export"));
    expect(response.status).toBe(403);
  });
});
