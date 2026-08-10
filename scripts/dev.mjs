/**
 * Dev server pro Windows: naslouchá na IPv6 dual-stack, takže
 * http://localhost:3000 funguje také přes [::1].
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.join(fileURLToPath(import.meta.url), "..", "..");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const extra = process.argv.slice(2);
const env = { ...process.env };

if (process.platform === "win32") {
  env.NODE_USE_SYSTEM_CA ??= "1";
}

const child = spawn(
  process.execPath,
  [nextCli, "dev", "-p", "3000", "-H", "::", ...extra],
  { stdio: "inherit", cwd: root, shell: false, env },
);

child.on("exit", (code) => process.exit(code ?? 0));
