import { describe, expect, it } from "vitest";
import redirectWorker from "../workers/www-redirect";

describe("www redirect worker", () => {
  it("permanently redirects the homepage to the canonical apex domain", async () => {
    const response = await redirectWorker.fetch(
      new Request("https://www.setrik.cz/"),
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://setrik.cz/");
  });

  it("preserves the requested path and query string", async () => {
    const response = await redirectWorker.fetch(
      new Request("https://www.setrik.cz/akce?q=maslo&sort=price"),
    );

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(
      "https://setrik.cz/akce?q=maslo&sort=price",
    );
  });
});
