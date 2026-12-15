import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./project-context.mjs", import.meta.url));

test("indexes tracked paths, reuses unchanged imports, and validates change evidence", () => {
  const cwd = mkdtempSync(path.join(process.cwd(), ".tmp-project-context-"));
  function git(...args) {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  }
  function put(file, content) {
    mkdirSync(path.join(cwd, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(cwd, file), content);
  }
  function run(...args) {
    return spawnSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" });
  }
  try {
    git("init");
    git("config", "user.name", "Fixture");
    git("config", "user.email", "fixture@example.test");
    put("src/lib/data.ts", "export const data = 1;");
    put("src/app/(public)/karty/page.tsx", 'import { data } from "@/lib/data"; export default () => data;');
    put("sql/001.sql", "select 1;");
    git("add", ".");
    git("commit", "-m", "Fixture");
    const base = git("rev-parse", "HEAD");
    assert.equal(JSON.parse(run("map").stdout).read, 2);
    assert.deepEqual(JSON.parse(run("find", "karty").stdout).routes.map((item) => item.path), ["/karty"]);
    assert.equal(JSON.parse(run("map").stdout).read, 0);
    assert.equal(JSON.parse(run("find", "data.ts").stdout).usedBy[0].file, "src/app/(public)/karty/page.tsx");

    put("src/lib/data.ts", "export const data = 2;");
    const warm = JSON.parse(run("map").stdout);
    assert.equal(warm.read, 1);
    assert.equal(warm.reused, 1);
    put("src/app/(public)/karty/page.tsx", "export default () => 1;");
    put("sql/001.sql", "select 2;");
    put(".env.local", "FAKE=example");
    git("add", ".");
    git("commit", "-m", "Evidence required");
    const rejected = run("check", base, "HEAD");
    assert.equal(rejected.status, 1);
    assert.match(rejected.stderr, /prohibited tracked artifact/);
    assert.match(rejected.stderr, /protected path/);
    assert.match(rejected.stderr, /UI evidence missing; manual verification required after deployment/);
    assert.ok(!rejected.stderr.includes("FAKE"));

    git("rm", ".env.local");
    put(".env.example", "SAFE=example");
    put("project/work/fixture.json", JSON.stringify({
      task: "Fixture", paths: ["src/app/(public)/karty/page.tsx", "sql/001.sql"],
      approval: "Fixture", preview: "Fixture", verification: "Fixture", desktop: "Fixture", mobile: "Fixture",
    }));
    git("add", ".");
    git("commit", "-m", "Add evidence and remove prohibited artifact");
    assert.equal(run("check", base, "HEAD").status, 0);
    const changed = JSON.parse(run("changed", base).stdout).changed;
    assert.ok(changed.includes(".env.example") && !changed.includes(".env.local"));
    const snapshot = JSON.parse(readFileSync(path.join(cwd, ".git/setrik-context/index-v1.json"), "utf8"));
    assert.deepEqual(snapshot.files["src/app/(public)/karty/page.tsx"].dependencies, [{ file: "src/lib/data.ts" }]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
