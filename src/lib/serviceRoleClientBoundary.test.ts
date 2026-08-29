import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = path.join(process.cwd(), "src");

const FORBIDDEN_CLIENT_IMPORTS = [
  "@/lib/supabaseAdmin",
  "@/lib/loadAdminEditorData",
  "@/lib/admin-guard",
  "@/lib/admin/dashboardMetrics",
  "@/lib/admin/dataQueries",
  "@/lib/admin/commandSearch",
  "SUPABASE_SERVICE_ROLE_KEY",
  "getSupabaseAdmin",
];

const SERVER_ONLY_ADMIN_PREFIXES = [
  "@/lib/admin/analytics/",
  "@/lib/analytics/ingest",
];

function walkSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkSourceFiles(full));
      continue;
    }
    if (entry.name.endsWith(".test.ts") || entry.name.endsWith(".test.tsx")) continue;
    if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(full);
  }
  return out.sort();
}

function isClientModule(source: string): boolean {
  return /^\s*["']use client["'];/m.test(source);
}

describe("service-role client boundary", () => {
  it("keeps the service-role client out of Client Components", () => {
    const violations: string[] = [];

    for (const file of walkSourceFiles(srcRoot)) {
      const source = fs.readFileSync(file, "utf8");
      if (!isClientModule(source)) continue;
      for (const needle of FORBIDDEN_CLIENT_IMPORTS) {
        if (source.includes(needle)) {
          violations.push(`${path.relative(process.cwd(), file)} contains ${needle}`);
        }
      }
      const withoutTypeImports = source.replace(
        /import\s+type[\s\S]*?from\s+["'][^"']+["'];?/g,
        "",
      );
      for (const prefix of SERVER_ONLY_ADMIN_PREFIXES) {
        if (withoutTypeImports.includes(prefix)) {
          violations.push(
            `${path.relative(process.cwd(), file)} imports server-only ${prefix}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("never exposes the service-role key through NEXT_PUBLIC_* names", () => {
    const hits: string[] = [];
    for (const file of walkSourceFiles(srcRoot)) {
      const source = fs.readFileSync(file, "utf8");
      if (/NEXT_PUBLIC_[A-Z0-9_]*SERVICE[A-Z0-9_]*ROLE/i.test(source)) {
        hits.push(path.relative(process.cwd(), file));
      }
    }
    expect(hits).toEqual([]);
  });
});
