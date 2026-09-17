import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("emergency stop worker", () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), "emergency-stop-worker.mjs"),
    "utf8",
  );

  it("does not contact any Supabase project", () => {
    expect(source).not.toMatch(/supabase\.co/i);
    expect(source).toContain("Probíhá údržba");
    expect(source).toContain("/sw.js");
  });

  it("is the worker deployed by the emergency workflow", () => {
    const workflow = fs.readFileSync(
      path.join(process.cwd(), ".github/workflows/emergency-stop.yml"),
      "utf8",
    );
    expect(workflow).toContain("emergency-stop-worker.mjs");
    expect(workflow).toContain("workflow_run");
    const ci = fs.readFileSync(
      path.join(process.cwd(), ".github/workflows/ci.yml"),
      "utf8",
    );
    expect(ci).toContain("SETRIK_ALLOW_PRODUCTION_DEPLOY");
  });
});
