/** Lightweight PDF page count from the Pages tree. */
export function countPdfPages(bytes: Uint8Array): number | null {
  if (bytes.length < 8) return null;
  const magic = String.fromCharCode(...bytes.subarray(0, 5));
  if (magic !== "%PDF-") return null;
  const sample = decodeLatin1(bytes.subarray(0, Math.min(bytes.length, 1_500_000)));
  const rooted = sample.match(/\/Type\s*\/Pages\b[^>]*\/Count\s+(\d+)/);
  if (rooted) { const n = Number.parseInt(rooted[1]!, 10); return Number.isFinite(n) && n > 0 ? n : null; }
  const reversed = sample.match(/\/Count\s+(\d+)[^>]*\/Type\s*\/Pages\b/);
  if (reversed) { const n = Number.parseInt(reversed[1]!, 10); return Number.isFinite(n) && n > 0 ? n : null; }
  return null;
}
function decodeLatin1(bytes: Uint8Array): string { let out = ""; for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]!); return out; }
