import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CoverRenderer } from "./types";

export function pdfStoragePath(retailerId: string, internalKey: string): string {
  return `${retailerId}/${internalKey}.pdf`;
}

export function coverStoragePath(pdfPath: string): string {
  return pdfPath.replace(/\.pdf$/i, "-cover.webp");
}

function run(cmd: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: "ignore" });
    child.on("error", () => resolve(127));
    child.on("close", (code) => resolve(code ?? 1));
  });
}

/**
 * Rasterizes the first PDF page only during ingest. Output is bounded and
 * compressed WebP so homepage/catalog never have to download a full PDF.
 */
export function createPdftoppmCoverRenderer(options: { dpi?: number; maxWidth?: number } = {}): CoverRenderer {
  const dpi = Math.max(48, Math.min(160, Math.trunc(options.dpi ?? 96)));
  const maxWidth = Math.max(480, Math.min(1800, Math.trunc(options.maxWidth ?? 1200)));
  return async (pdfBytes) => {
    const dir = await mkdtemp(join(tmpdir(), "setrik-leaflet-cover-"));
    const pdfPath = join(dir, "input.pdf");
    const prefix = join(dir, "page");
    try {
      await writeFile(pdfPath, pdfBytes);
      const code = await run("pdftoppm", [
        "-webp",
        "-f", "1",
        "-singlefile",
        "-r", String(dpi),
        "-scale-to-x", String(maxWidth),
        "-scale-to-y", "-1",
        "-webpopt", "quality=82",
        pdfPath,
        prefix,
      ]);
      if (code !== 0) return null;
      return await readFile(`${prefix}.webp`);
    } catch {
      return null;
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  };
}
