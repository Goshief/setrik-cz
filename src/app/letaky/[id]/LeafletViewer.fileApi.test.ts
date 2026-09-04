import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("LeafletViewer file API wiring", () => {
  it("loads the document through /api/letaky/[id]/file and never embeds a service-role key", () => {
    const source = readFileSync(new URL("./LeafletViewer.tsx", import.meta.url), "utf8");

    expect(source).toContain("leafletFileApiPath");
    expect(source).toContain('from "@/lib/activeLeaflet"');
    expect(source).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");
    expect(source).not.toContain("SUPABASE_SERVICE_ROLE");
    expect(source).not.toContain("getSupabaseAdmin");
    expect(source).not.toContain("createSignedUrl");
  });
});
