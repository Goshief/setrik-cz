import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const root = ".next/static";
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const paths = await Promise.all(entries.map(entry =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
  ));
  return paths.flat();
}
const files = (await walk(root)).filter(file => file.endsWith(".js"));
if (!files.length) throw new Error("No client JS chunks found; run npm run build first.");
const rows = await Promise.all(files.map(async file => {
  const bytes = await readFile(file);
  return { file: relative(root, file), raw: bytes.length, gzip: gzipSync(bytes).length };
}));
rows.sort((a, b) => b.gzip - a.gzip);
const kib = n => (n / 1024).toFixed(2);
console.log("Client JS chunks:", rows.length);
console.log("All emitted chunks (not per-page transfer):", kib(rows.reduce((n, r) => n + r.raw, 0)), "KiB raw,", kib(rows.reduce((n, r) => n + r.gzip, 0)), "KiB gzip");
console.table(rows.slice(0, 30).map(r => ({ file: r.file, rawKiB: kib(r.raw), gzipKiB: kib(r.gzip) })));
