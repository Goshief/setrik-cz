import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const env = { ...process.env };

if (process.platform === "win32") {
  env.NODE_USE_SYSTEM_CA ??= "1";
  const compat = path.join(root, "scripts", "windows-readlink-compat.cjs");
  env.NODE_OPTIONS = [env.NODE_OPTIONS, `--require=${JSON.stringify(compat)}`]
    .filter(Boolean)
    .join(" ");
}

const result = spawnSync(process.execPath, [nextBin, "build", "--webpack"], {
  cwd: root,
  env,
  stdio: "inherit",
  shell: false,
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
