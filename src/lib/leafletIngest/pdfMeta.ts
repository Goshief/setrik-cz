/**
 * Lightweight PDF page count from the Pages tree `/Count`.
 * No native deps. Returns null when the catalog cannot be read.
 */
export function countPdfPages(bytes: Uint8Array): number | null {
  if (bytes.length < 8) return null;
  const head = bytes.subarray(0, 8);
  const magic = String.fromCharCode(...head.subarray(0, 5));
  if (magic !== "%PDF-") return null;

  const sample = decodeLatin1(bytes.subarray(0, Math.min(bytes.length, 1_500_000)));
  const rooted = sample.match(/\/Type\s*\/Pages\b[^>]*\/Count\s+(\d+)/);
  if (rooted) {
    const n = Number.parseInt(rooted[1]!, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const reversed = sample.match(/\/Count\s+(\d+)[^>]*\/Type\s*\/Pages\b/);
  if (reversed) {
    const n = Number.parseInt(reversed[1]!, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function decodeLatin1(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]!);
  }
  return out;
}

/** Minimal PDF used in tests (catalog Count). */
export function fixturePdfBytes(pageCount = 2): Uint8Array {
  const kids = Array.from({ length: pageCount }, (_, i) => `${3 + i} 0 R`).join(" ");
  const pageObjs = Array.from({ length: pageCount }, (_, i) => {
    const id = 3 + i;
    return `${id} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj`;
  }).join("\n");
  const body = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Count ${pageCount} /Kids [${kids}] >>
endobj
${pageObjs}
trailer
<< /Root 1 0 R >>
%%EOF
`;
  return Uint8Array.from(body, (ch) => ch.charCodeAt(0));
}
