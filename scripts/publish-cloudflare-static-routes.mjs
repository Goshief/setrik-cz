import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const mappings = [
  [path.join(root, ".next", "server", "app", "index.html"), path.join(root, ".open-next", "assets", "index.html")],
  [path.join(root, ".next", "server", "app", "prihlaseni.html"), path.join(root, ".open-next", "assets", "prihlaseni.html")],
];

for (const [source, destination] of mappings) {
  if (!fs.existsSync(source)) {
    throw new Error(`Missing prerendered critical route: ${source}`);
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  process.stdout.write(`Published Static Asset ${path.relative(root, destination)}\n`);
}