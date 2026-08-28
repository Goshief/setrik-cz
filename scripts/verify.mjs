/**
 * Canonical production verification for setrik-cz.
 *
 * Runs lint → typecheck → tests (including contract tests) in order.
 * Invokes local binaries directly so this script cannot recurse through npm.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const steps = [
  { label: "lint", bin: "eslint", args: [] },
  { label: "typecheck", bin: "tsc", args: ["--noEmit", "--incremental", "false"] },
  { label: "test", bin: "vitest", args: ["run"] },
];

function binPath(name) {
  return path.join(root, "node_modules", ".bin", name);
}

for (const step of steps) {
  console.log(`\n==> verify: ${step.label}\n`);
  const result = spawnSync(binPath(step.bin), step.args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
    shell: false,
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log("\n==> verify: ok\n");
