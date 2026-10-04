import { allowedPdfSource } from "@/lib/leafletSourcePolicy";

export const ADMIN_LEAFLET_UPLOAD_BYTES = 40 * 1024 * 1024;

export const ADMIN_LEAFLET_RETAILERS = [
  ["albert", "Albert"],
  ["billa", "Billa"],
  ["dm", "Dm Drogerie"],
  ["globus", "Globus"],
  ["kaufland", "Kaufland"],
  ["kosik", "Košík"],
  ["lidl", "Lidl"],
  ["penny", "Penny"],
  ["rohlik", "Rohlík"],
  ["rossmann", "Rossmann"],
  ["tesco", "Tesco"],
  ["teta", "Teta"],
] as const;

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type AdminLeafletDraft = {
  retailerId: string;
  title: string;
  filename: string;
  validFrom: string;
  validTo: string;
  sourceUrl: string | null;
};

export function parseAdminLeafletInput(input: {
  retailerId: string;
  title: string;
  validFrom: string;
  validTo: string;
  pdfUrl: string;
  hasPdfFile: boolean;
  keepExistingPdf?: boolean;
}): { ok: true; draft: AdminLeafletDraft } | { ok: false; error: string } {
  const retailerId = input.retailerId.trim().toLowerCase();
  if (!ADMIN_LEAFLET_RETAILERS.some(([id]) => id === retailerId)) {
    return { ok: false, error: "Vyber obchod." };
  }
  const title = input.title.replace(/\s+/g, " ").trim();
  if (title.length < 2 || title.length > 140) {
    return { ok: false, error: "Název musí mít 2 až 140 znaků." };
  }
  const validFrom = calendarDay(input.validFrom);
  const validTo = calendarDay(input.validTo);
  if (!validFrom || !validTo || validFrom > validTo) {
    return { ok: false, error: "Platnost od musí být stejný den nebo dřív než platnost do." };
  }
  const pdfUrl = input.pdfUrl.trim();
  const source = pdfUrl ? allowedPdfSource(pdfUrl) : null;
  if (pdfUrl && !source) {
    return { ok: false, error: "Odkaz na PDF musí být přímo z webu Albertu, Lidlu, Kauflandu, Billa Publitas nebo Teta. Jinak nahraj soubor PDF." };
  }
  if (!input.hasPdfFile && !source && !input.keepExistingPdf) {
    return { ok: false, error: "Nahraj PDF, nebo vlož odkaz na PDF obchodu." };
  }
  return {
    ok: true,
    draft: {
      retailerId,
      title,
      filename: `${title.replace(/[\\/:*?"<>|]+/g, " ").trim()}.pdf`,
      validFrom,
      validTo,
      sourceUrl: source ? source.toString() : null,
    },
  };
}

function calendarDay(value: string): string | null {
  const match = YMD_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}
