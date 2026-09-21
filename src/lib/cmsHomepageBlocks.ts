import { validateCmsHref } from "@/lib/cmsLinks";
import type { CmsFieldErrors } from "@/lib/cmsNavigation";

export const CMS_HOME_BLOCKS_KEY = "home.blocks";

export type CmsHomeBlockType = "hero" | "feed" | "note" | "cta" | "sponsored";

export type CmsHomeBlock = {
  id: string;
  type: CmsHomeBlockType;
  enabled: boolean;
  order: number;
  title?: string;
  subtitle?: string;
  text?: string;
  ctaLabel?: string;
  ctaHref?: string;
  highlighted?: boolean;
  sponsored?: boolean;
};

export type CmsHomeBlocksDocument = {
  version: 1;
  blocks: CmsHomeBlock[];
};

export const DEFAULT_HOME_BLOCKS: CmsHomeBlocksDocument = {
  version: 1,
  blocks: [
    {
      id: "hero",
      type: "hero",
      enabled: true,
      order: 1,
      title: "Šetřete až 8 000 Kč měsíčně na vašich nákupech!",
      subtitle: "Porovnejte aktuální letákové nabídky a plánujte nákup chytřeji.",
      ctaLabel: "Prohlédnout nabídky",
      ctaHref: "/hledani",
      highlighted: false,
      sponsored: false,
    },
    {
      id: "feed",
      type: "feed",
      enabled: true,
      order: 2,
      title: "Aktuální nabídky",
      subtitle: "Orientační přehled aktuálních letákových nabídek.",
      highlighted: false,
      sponsored: false,
    },
    {
      id: "sponsored_products",
      type: "sponsored",
      enabled: false,
      order: 3,
      title: "Sponzorované produkty",
      subtitle: "Placená zvýraznění aktuálních nabídek.",
      highlighted: false,
      sponsored: true,
    },
    {
      id: "footer_note",
      type: "note",
      enabled: true,
      order: 4,
      text: "Nabídky mají orientační charakter a mohou se lišit podle konkrétní prodejny.",
      highlighted: false,
      sponsored: false,
    },
  ],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const BLOCK_TYPES = new Set<CmsHomeBlockType>(["hero", "feed", "note", "cta", "sponsored"]);

function normalizeBlock(
  raw: unknown,
  index: number,
): { block: CmsHomeBlock | null; errors: CmsFieldErrors } {
  if (!isRecord(raw)) {
    return { block: null, errors: { [`blocks.${index}`]: "Blok musí být objekt." } };
  }
  const errors: CmsFieldErrors = {};
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const type = typeof raw.type === "string" && BLOCK_TYPES.has(raw.type as CmsHomeBlockType)
    ? (raw.type as CmsHomeBlockType)
    : null;
  const enabled = raw.enabled !== false;
  const order =
    typeof raw.order === "number" && Number.isFinite(raw.order) ? raw.order : index + 1;
  const title = typeof raw.title === "string" ? raw.title.trim() : undefined;
  const subtitle = typeof raw.subtitle === "string" ? raw.subtitle.trim() : undefined;
  const text = typeof raw.text === "string" ? raw.text.trim() : undefined;
  const ctaLabel = typeof raw.ctaLabel === "string" ? raw.ctaLabel.trim() : undefined;
  const ctaHrefRaw = typeof raw.ctaHref === "string" ? raw.ctaHref : undefined;
  const highlighted = raw.highlighted === true;
  const sponsored = raw.sponsored === true;

  if (!id) errors[`blocks.${index}.id`] = "Chybí id bloku.";
  if (!type) errors[`blocks.${index}.type`] = "Neplatný typ bloku.";
  if (type === "hero" || type === "feed" || type === "cta" || type === "sponsored") {
    if (!title) errors[`blocks.${index}.title`] = "Zadejte nadpis bloku.";
  }
  if (type === "note" && !text) {
    errors[`blocks.${index}.text`] = "Zadejte text poznámky.";
  }
  let ctaHref: string | undefined;
  if (ctaHrefRaw != null && ctaHrefRaw.trim() !== "") {
    const check = validateCmsHref(ctaHrefRaw);
    if (!check.ok) errors[`blocks.${index}.ctaHref`] = check.error;
    else ctaHref = check.href;
  }

  if (Object.keys(errors).length) return { block: null, errors };

  return {
    block: {
      id,
      type: type!,
      enabled,
      order,
      title,
      subtitle,
      text,
      ctaLabel,
      ctaHref,
      highlighted,
      sponsored,
    },
    errors: {},
  };
}

export function parseHomeBlocks(
  raw: string | null | undefined,
): { doc: CmsHomeBlocksDocument; parseError: string | null } {
  if (raw == null || raw.trim() === "") {
    return { doc: structuredClone(DEFAULT_HOME_BLOCKS), parseError: null };
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed) || !Array.isArray(parsed.blocks)) {
      return {
        doc: structuredClone(DEFAULT_HOME_BLOCKS),
        parseError: "Dokument homepage bloků je neplatný.",
      };
    }
    const blocks: CmsHomeBlock[] = [];
    for (let index = 0; index < parsed.blocks.length; index += 1) {
      const { block, errors } = normalizeBlock(parsed.blocks[index], index);
      if (!block) {
        return {
          doc: structuredClone(DEFAULT_HOME_BLOCKS),
          parseError: Object.values(errors)[0] ?? "Neplatný blok homepage.",
        };
      }
      blocks.push(block);
    }
    return {
      doc: { version: 1, blocks: [...blocks].sort((a, b) => a.order - b.order) },
      parseError: null,
    };
  } catch {
    return {
      doc: structuredClone(DEFAULT_HOME_BLOCKS),
      parseError: "JSON homepage bloků je poškozený — použity výchozí bloky.",
    };
  }
}

export function validateHomeBlocksPayload(
  raw: unknown,
): { ok: true; value: string; doc: CmsHomeBlocksDocument } | { ok: false; fieldErrors: CmsFieldErrors } {
  if (!isRecord(raw) || !Array.isArray(raw.blocks)) {
    return { ok: false, fieldErrors: { blocks: "Očekáván objekt s polem blocks." } };
  }
  if (raw.blocks.length === 0) {
    return { ok: false, fieldErrors: { blocks: "Přidejte alespoň jeden blok." } };
  }
  if (raw.blocks.length > 40) {
    return { ok: false, fieldErrors: { blocks: "Maximálně 40 bloků." } };
  }

  const fieldErrors: CmsFieldErrors = {};
  const blocks: CmsHomeBlock[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < raw.blocks.length; index += 1) {
    const { block, errors } = normalizeBlock(raw.blocks[index], index);
    Object.assign(fieldErrors, errors);
    if (!block) continue;
    if (seen.has(block.id)) {
      fieldErrors[`blocks.${index}.id`] = "Duplicitní id bloku.";
    }
    seen.add(block.id);
    blocks.push(block);
  }

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  const doc: CmsHomeBlocksDocument = {
    version: 1,
    blocks: [...blocks].sort((a, b) => a.order - b.order),
  };
  return { ok: true, doc, value: JSON.stringify(doc) };
}

export function enabledHomeBlocks(doc: CmsHomeBlocksDocument): CmsHomeBlock[] {
  return doc.blocks.filter((block) => block.enabled).sort((a, b) => a.order - b.order);
}
