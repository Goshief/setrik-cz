import { deflateSync } from "node:zlib";
import {
  leafletCoverApiPath,
  leafletDetailPath,
  leafletValidityLabel,
  type ActiveLeaflet,
  type ActiveLeafletDocument,
} from "@/lib/activeLeaflet";

/** Local-only document ids. Never used as production retailer cards. */
export const DEV_IMAGE_LEAFLET_ID = "aaaaaaaa-bbbb-4ccc-8ddd-000000000001";
export const DEV_PDF_LEAFLET_ID = "aaaaaaaa-bbbb-4ccc-8ddd-000000000002";

export function shouldServeDevLeafletFixtures(
  nodeEnv = process.env.NODE_ENV,
): boolean {
  return nodeEnv === "development";
}

export function isDevLeafletFixtureId(id: string): boolean {
  return id === DEV_IMAGE_LEAFLET_ID || id === DEV_PDF_LEAFLET_ID;
}

function crc32(buf: Buffer): number {
  let c = ~0 >>> 0;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return ~c >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

export function solidPng(
  width: number,
  height: number,
  rgb: [number, number, number],
): Buffer {
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      const i = row + 1 + x * 3;
      raw[i] = rgb[0];
      raw[i + 1] = rgb[1];
      raw[i + 2] = rgb[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function buildSimplePdf(pageLabels: readonly string[]): Buffer {
  const n = pageLabels.length;
  const objects: string[] = [];
  const kids = pageLabels.map((_, i) => `${3 + i} 0 R`).join(" ");
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  const fontObj = 3 + n;
  const contentStart = fontObj + 1;
  for (let i = 0; i < n; i++) {
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 560] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentStart + i} 0 R >>`,
    );
  }
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  for (const label of pageLabels) {
    const safe = label.replace(/[()\\]/g, " ");
    const stream = `BT /F1 18 Tf 40 500 Td (${safe}) Tj ET`;
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }

  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

const IMAGE_BYTES = solidPng(400, 560, [22, 101, 52]);
const PDF_BYTES = buildSimplePdf(["Dev letak strana 1", "Dev letak strana 2", "Dev letak strana 3"]);
const PDF_COVER_BYTES = solidPng(400, 560, [7, 87, 199]);

type FixtureRecord = {
  document: ActiveLeafletDocument;
  leaflet: ActiveLeaflet;
  file: { body: Buffer; contentType: string };
  cover: { body: Buffer; contentType: string };
};

function fixture(
  id: string,
  retailerId: string,
  retailerName: string,
  title: string,
  mimeKind: ActiveLeafletDocument["mimeKind"],
  pageCount: number,
  sourceUrl: string,
  file: { body: Buffer; contentType: string },
  cover: { body: Buffer; contentType: string },
): FixtureRecord {
  const validFrom = "2026-01-01";
  const validTo = "2026-12-31";
  const document: ActiveLeafletDocument = {
    id,
    retailerId,
    retailerName,
    title,
    validFrom,
    validTo,
    sourceUrl,
    internalLeafletKey: `dev-fixture-${retailerId}`,
    createdAt: "2026-09-04T00:00:00Z",
    storageBucket: "dev-leaflets",
    storagePath: `${retailerId}/fixture.${mimeKind === "pdf" ? "pdf" : "png"}`,
    pageCount,
    filename: `${retailerId}.${mimeKind === "pdf" ? "pdf" : "png"}`,
    processingStatus: "ready",
    mimeKind,
  };
  const leaflet: ActiveLeaflet = {
    id,
    retailerId,
    retailerName,
    title,
    validFrom,
    validTo,
    validLabel: leafletValidityLabel(validFrom, validTo),
    pageCount,
    coverHref: leafletCoverApiPath(id),
    href: leafletDetailPath(id),
    sourceUrl,
    mimeKind,
    hasStoredDocument: true,
  };
  return { document, leaflet, file, cover };
}

const FIXTURES: Record<string, FixtureRecord> = {
  [DEV_IMAGE_LEAFLET_ID]: fixture(
    DEV_IMAGE_LEAFLET_ID,
    "dev-alpha",
    "Dev Alpha",
    "Dev Alpha: lokální leták",
    "image",
    1,
    "https://example.com/dev-leaflets/alpha.png",
    { body: IMAGE_BYTES, contentType: "image/png" },
    { body: IMAGE_BYTES, contentType: "image/png" },
  ),
  [DEV_PDF_LEAFLET_ID]: fixture(
    DEV_PDF_LEAFLET_ID,
    "dev-beta",
    "Dev Beta",
    "Dev Beta: lokální leták",
    "pdf",
    3,
    "https://example.com/dev-leaflets/beta.pdf",
    { body: PDF_BYTES, contentType: "application/pdf" },
    { body: PDF_COVER_BYTES, contentType: "image/png" },
  ),
};

export function getDevLeafletFixtureIds(): string[] {
  return [DEV_IMAGE_LEAFLET_ID, DEV_PDF_LEAFLET_ID];
}

export function getDevLeafletById(id: string): {
  kind: "ok";
  document: ActiveLeafletDocument;
  leaflet: ActiveLeaflet;
} | null {
  const record = FIXTURES[id];
  if (!record) return null;
  return { kind: "ok", document: record.document, leaflet: record.leaflet };
}

export function getDevLeafletFixtureFile(
  id: string,
): { body: Buffer; contentType: string } | null {
  return FIXTURES[id]?.file ?? null;
}

export function getDevLeafletFixtureCover(
  id: string,
): { body: Buffer; contentType: string } | null {
  return FIXTURES[id]?.cover ?? null;
}

export function buildDevLeafletLoadResult(): {
  kind: "ok";
  documents: ActiveLeafletDocument[];
  leaflets: ActiveLeaflet[];
} {
  const records = getDevLeafletFixtureIds().map((id) => FIXTURES[id]!);
  return {
    kind: "ok",
    documents: records.map((record) => record.document),
    leaflets: records.map((record) => record.leaflet),
  };
}
