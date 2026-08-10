import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextDir = path.join(root, ".next");
try {
  fs.rmSync(nextDir, { recursive: true, force: true });
  process.stdout.write(`Removed ${nextDir}\n`);
} catch (e) {
  if (e && typeof e === "object" && "code" in e && e.code === "ENOENT") {
    process.stdout.write("No .next to remove\n");
  } else {
    process.stderr.write(String(e) + "\n");
    process.exitCode = 1;
  }
}
