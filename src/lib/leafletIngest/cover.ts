import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CoverRenderer } from "./types";

export function pdfStoragePath(retailerId: string, internalKey: string): string {
  return `${retailerId}/${internalKey}.pdf`;
}

/** Sibling of the PDF: `{stem}-cover.webp` — matches coverCandidatePaths(). */
export function coverStoragePath(pdfPath: string): string {
  return pdfPath.replace(/\.pdf$/i, "-cover.webp");
}

/**
 * Rasterize page 1 via `pdftoppm` when present. Never runs in a web request
 * path — ingest scripts only. Returns null when the binary is missing.
 */
export function createPdftoppmCoverRenderer(): CoverRenderer {
  return async (pdfBytes) => {
    const dir = await mkdtemp(join(tmpdir(), "setrik-leaflet-cover-"));
    const pdfPath = join(dir, "input.pdf");
    const prefix = join(dir, "page");
    try {
      await writeFile(pdfPath, pdfBytes);
      const code = await run("pdftoppm", [
        "-webp",
        "-f",
        "1",
        "-singlefile",
        "-r",
        "72",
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

function run(cmd: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: "ignore" });
    child.on("error", () => resolve(127));
    child.on("close", (code) => resolve(code ?? 1));
  });
}
