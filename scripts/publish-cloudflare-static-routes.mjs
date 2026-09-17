import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const staticRoutes = [
  ["index.html", "index.html"],
  ["prihlaseni.html", "prihlaseni.html"],
  ["slevy.html", "slevy.html"],
  ["poloha.html", "poloha.html"],
  ["akce.html", "akce.html"],
  ["zrnka.html", "zrnka.html"],
  ["podminky.html", "podminky.html"],
];

const mappings = staticRoutes.map(([sourceName, destinationName]) => [
  path.join(root, ".next", "server", "app", sourceName),
  path.join(root, ".open-next", "assets", destinationName),
]);

for (const [source, destination] of mappings) {
  if (!fs.existsSync(source)) {
    throw new Error(`Missing prerendered critical route: ${source}`);
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  process.stdout.write(`Published Static Asset ${path.relative(root, destination)}\n`);
}

