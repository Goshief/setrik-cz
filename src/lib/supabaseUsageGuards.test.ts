import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("Supabase free-tier usage guards", () => {
  it("never persists generated badge telemetry on homepage requests", () => {
    const source = read("src/lib/promoBadgeEvents.ts");
    expect(source).toContain('if (event.eventType === "badge_generated") return;');
    expect(source).toContain('events.filter((event) => event.eventType !== "badge_generated")');
    expect(source).toContain("trackableEvents.map(toPromoBadgeEventRow)");
  });

  it("reuses successful CMS reads and invalidates on CMS edits", () => {
    const source = read("src/lib/content.ts");
    expect(source).toContain('tags: ["setrik-cms-content"], revalidate: false');
    expect(source.match(/revalidateTag\("setrik-cms-content", \{ expire: 0 \}\)/g)).toHaveLength(2);
    expect(source).toContain("if (error) throw new Error(error.message)");
  });

  it("caches public branch directory by URL for one hour", () => {
    const source = read("src/lib/storeDirectory.ts");
    expect(source).toContain("next: { revalidate: 3600 }");
    expect(source).toContain('endpoint.searchParams.set("is_active", "eq.true")');
  });
});
