import type { Metadata } from "next";

const SITE = "Šetřík";

/** Zobrazení dotazu v title/description (slova s počátečním písmenem). */
export function formatQueryForSeoDisplay(q: string): string {
  const t = q.trim();
  if (!t) return "";
  return t
    .split(/\s+/)
    .map(
      (w) =>
        w.charAt(0).toLocaleUpperCase("cs-CZ") + w.slice(1).toLowerCase(),
    )
    .join(" ");
}

const HLEDANI_EMPTY_TITLE = `Vyhledávání letákových nabídek | ${SITE}`;
const HLEDANI_EMPTY_DESC =
  "Hledejte položku v letákových nabídkách. Orientační porovnání a doporučení na základě databáze — ne záruka ceny v prodejně.";

export function buildHledaniMetadata(qRaw: string): Metadata {
  const q = qRaw.trim();
  const display = formatQueryForSeoDisplay(q);

  if (!display) {
    return {
      title: HLEDANI_EMPTY_TITLE,
      description: HLEDANI_EMPTY_DESC,
      alternates: { canonical: "/hledani" },
      openGraph: {
        title: HLEDANI_EMPTY_TITLE,
        description: HLEDANI_EMPTY_DESC,
        type: "website",
        locale: "cs_CZ",
        url: "/hledani",
      },
    };
  }

  const title = `${display} – porovnání letákových nabídek | ${SITE}`;
  const description = `Přehled dostupných letákových nabídek pro položku ${display}. Orientační porovnání cen a doporučení na základě databáze.`;
  const canonicalPath = `/hledani?q=${encodeURIComponent(q)}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title,
      description,
      type: "website",
      locale: "cs_CZ",
      url: canonicalPath,
    },
  };
}
