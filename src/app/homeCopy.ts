/**
 * Domovská stránka — SEO, footer, CTR C / CTR V (copy-paste), UX /hledani (H.), terminologie (I.), právní rámec /hledani (J.).
 * Nabídková karta `/nabidkova-karta` — 4. A–D, E UX (`NABIDKOVA_KARTA_UX_E`), F přejmenování (`NABIDKOVA_KARTA_RENAME_F`), G právní ochrana (`NABIDKOVA_KARTA_LEGAL_G`).
 * Premium paywall Esterka — `PREMIUM_PAYWALL_ESTERKA`, CTR `PREMIUM_PAYWALL_ESTERKA_CTR_C` / `_CTR_V`, pricing P1–P8 (`PREMIUM_PRICING_P`).
 * Vše orientační; žádné záruky rozdílu ceny ani budoucí ceny.
 */

/** L1 — globální disclaimer (komponenta `LegalNotice`, patička feedu). */
export const LEGAL_L1_GLOBAL_NOTICE =
  "Šetřík zobrazuje orientační informace na základě dostupných letákových dat. Údaje se mohou lišit podle konkrétní prodejny a aktuální nabídky." as const;

/** L3 — jednotná formulace zdroje dat (copy v UI). */
export const LEGAL_L3_DATA_SOURCE =
  "na základě dostupných letákových dat v databázi Šetříku" as const;

/** L3 — věta od začátku (kapitálka). */
export const LEGAL_L3_DATA_SOURCE_SENTENCE =
  "Na základě dostupných letákových dat v databázi Šetříku" as const;

/** L5 — disclaimer u všech textů Esterky. */
export const LEGAL_L5_ESTERKA_DISCLAIMER =
  "Doporučení je orientační a vychází z dostupných dat. Nejde o závazné tvrzení ani předpověď." as const;

/**
 * L2 — částka v UI: ne „Až X Kč“ samostatně, ale význam rozdílu v datech.
 */
export function formatDiffAmountLabel(amountKc: number): string {
  return `Rozdíl v dostupných datech až ${amountKc} Kč`;
}

/** L6 — jediný zdroj pravdy pro domovské SEO (title + description). */
export const HOME_SEO = {
  title: "Porovnání letákových nabídek a orientační rozdíly | Šetřík",
  description:
    "Vyhledejte položku a zjistěte orientační rozdíly v letákových nabídkách. Šetřík porovnává dostupná data a pomáhá se zorientovat v cenách.",
} as const;

/** Patička feedu — shodné s L1 (`LEGAL_L1_GLOBAL_NOTICE`). */
export const HOME_FOOTER_DISCLAIMER = LEGAL_L1_GLOBAL_NOTICE;

/**
 * Hlavní KPI blok (hero L10: „orientační“, „databáz“, „může“ + L3 zdroj dat).
 * Ukázkové číslo v CTR: viz `formatDiffAmountLabel(412)`.
 */
export const HOME_MAIN_KPI = {
  title: "Přehled možných rozdílů v cenách",
  sub: `Orientační rozdíl ${LEGAL_L3_DATA_SOURCE} — výsledek může se lišit od konkrétní prodejny.`,
  foot: "Vyhodnoceno z databáze Šetříku",
} as const;

export const HOME_SEARCH = {
  placeholder: "Hledejte položku (např. sýr Apetito, mléko, máslo)",
  hint: "Zobrazíme dostupné letákové nabídky a orientační vyhodnocení",
} as const;

/**
 * Domovská landing (/) — struktura: prodej → použití → monetizace (viz produktová spec).
 * Reklamní štítky (sponzorováno / partner) zobrazujeme jen s daty z backendu.
 */
export const HOME_LANDING = {
  locationLabel: "Praha a okolí",
  /** Mini KPI v červené liště — srozumitelnější než samotné číslo */
  savingsKpiLabel: "Dnešní úspora",
  heroTitle: "Šetřete až 8 000 Kč měsíčně na vašich nákupech!",
  heroSubtitle: "Najděte nejlepší slevy a akce ve vašem okolí.",
  heroCta: "Vyzkoušejte zdarma",
  heroLegalMicro:
    "Příklad orientačního horního odhadu z interní metodiky (letáková data); skutečná hodnota závisí na nákupech a aktuální nabídce.",
  searchPlaceholder: "Hledat produkty nebo obchody…",
  searchMicHint: "Hlasové hledání připravujeme",
  feedSectionTitle: "🔥 Co se dnes vyplatí",
  feedSectionLead:
    "Konkrétní nabídky z databáze — orientační rozdíl a načasování nákupu.",
  /** Nejvyšší orientační rozdíl ve výřezu — budoucí placené topování může použít stejný vizuál */
  badgeTopOffer: "TOP NABÍDKA",
  /** Společný disclaimer pod produktovým feedem, ne opakovaně na kartách. */
  feedAdFormatsNote:
    "Ceny a dostupnost se mohou lišit podle prodejny. Podrobnosti ověřte v nabídce obchodu.",
  esterkaPremiumTitle: "Esterka radí",
  esterkaPremiumBody:
    "Pomáhám ti orientovat se v nabídkách. Rozšířené funkce Premium teprve připravujeme.",
  esterkaPremiumCta: "Více o Zrnkách",
  cartTitle: "Váš nákupní košík",
  cartEmpty: "Zatím prázdný — přidejte nabídky z výběru.",
  /** Položky v košíku s orientačním součtem z aktuálního feedu na úvodní stránce */
  cartLineSavings: (countWord: string, amountKc: number) =>
    `${countWord} · Ušetříte orientační až ${amountKc} Kč`,
  cartLineNoMatch:
    "Položky v košíku nejsou v aktuálním výřezu feedu — přesný odhad v Nabídkové kartě.",
  cartCta: "Zobrazit košík",
  premiumFeedLead: "Esterka vidí ještě lepší nabídky!",
  premiumFeedCta: "Zobrazit více s Premium",
  trustHow: "Jak to funguje?",
  trustPartner: "Nezávislé srovnání",
  trustRetailers: "Obchody v datech",
  trustRetailersSub:
    "Zahrnuté obchody vycházejí z dostupných dat; jejich uvedení neznamená partnerství.",
  /** Patička — krátká právní vrstva (doplňuje L1) */
  footerLeafletDisclaimer:
    "Ceny a slevy vycházejí z dostupných letákových dat a mohou se lišit podle prodejny a času.",
} as const;

/**
 * Blok výsledků vyhledávání (/) — rozhodovací feed: teď vs. počkat, kde výhodněji.
 * Ne katalog, ne seznam obchodů ani letáků.
 */
export const HOME_SEARCH_RESULTS = {
  heading: "Rozhodovací feed",
  lead:
    "Orientačně uvidíte, kde je nabídka výhodnější a jestli má smysl řešit nákup teď, nebo počkat. Tohle není katalog ani seznam obchodů a letáků — jen řádky nabídek z databáze k rychlému porovnání (max. 200 na dotaz). Údaje vycházejí z databáze a mohou se lišit od prodejny.",
  /** Pro <caption> tabulky (screen readery) */
  tableCaptionSr:
    "Rozhodovací feed: orientační srovnání nabídek z databáze. K rozhodnutí, kde je výhodněji a jestli jednat teď nebo počkat — ne jako katalog ani výpis obchodů.",
} as const;

/** Hlavička stránky výsledků (/hledani?q=) — sekce C.1 */
export const HOME_SEARCH_PAGE_HEADER = {
  /** H1: `Výsledky pro: „{dotaz}“` — dotaz se skládá v UI z `formatQueryForSeoDisplay` */
  h1Prefix: "Výsledky pro:",
  sub: "Porovnání dostupných letákových nabídek v databázi",
  microDisclaimer:
    "Údaje mají orientační charakter a mohou se lišit podle konkrétní prodejny.",
} as const;

/** Sekce C.2 — mini KPI na /hledani?q= */
export const HLEDANI_QUICK_SUMMARY = {
  title: "Přehled možných rozdílů",
  foot: "Na základě dostupných letákových dat se může vyplatit počkat několik dní",
} as const;

/**
 * H. UX principy — stránka `/hledani` musí být lehká na scroll, jednoduchá, bez paralýzy rozhodování.
 * Návrhy v UI a copy držte v souladu s `must` / `forbidden` / `allowed`.
 */
export const HLEDANI_UX_PRINCIPLES = {
  must: [
    "rychlý scroll (lehká stránka)",
    "jednoduchost",
    "bez rozhodovací paralýzy",
  ],
  forbidden: [
    "tabulky",
    "příliš mnoho dat najednou",
    "grafy",
    "desítky filtrů",
    "dlouhé texty",
  ],
  allowed: [
    "velké číslo (KPI)",
    "krátký status",
    "jednoduchý text",
    "jasné pořadí",
  ],
} as const;

/**
 * I. Co jsme změnili — sjednocení copy (původní → nové).
 * Používejte nové výrazy v uživatelském textu; staré jsou jen referenční mapa.
 */
export const HOME_TERMINOLOGY_I = {
  pairs: [
    { from: "seznam produktů", to: "seznam nabídek" },
    { from: "cena", to: "rozdíl ceny" },
    { from: "koupit", to: "řešit" },
    { from: "sleva", to: "nabídka" },
    { from: "nejlepší cena", to: "orientační výhodnost" },
  ],
} as const;

/** Řazení feedu na /hledani — URL `sort`, výchozí = největší rozdíl */
export const FEED_SORT_OPTIONS = [
  { value: "savings_desc", label: "🔥 Největší rozdíl ceny" },
  { value: "valid_to_asc", label: "Nejbližší nabídka" },
  { value: "date_desc", label: "Aktuální nabídky" },
  { value: "store_asc", label: "Podle řetězce" },
] as const;

/** Esterka na stránce výsledků hledání (/hledani?q=) — E. */
/** Sticky CTA pod výsledky hledání — F. */
export const HLEDANI_STICKY_CTA = {
  addSelected: "Přidat vybrané nabídky do Nabídkové karty",
  watch: "Sledovat vývoj nabídky",
  hint: "Vyberte nabídky zaškrtnutím výše.",
} as const;

export const HLEDANI_ESTERKA = {
  topTitle: "Esterka doporučuje",
  topQuote:
    "„U této položky se může výhodnější nabídka objevit během několika dní.“",
  topCta: "Zobrazit detail doporučení",
  /** Pod odkazem v horním pásu — L5 */
  topMicro: LEGAL_L5_ESTERKA_DISCLAIMER,
  betweenLead: "Esterka",
  betweenQuote: "„Podle databáze se tyto nabídky opakují.“",
  betweenMicro: LEGAL_L5_ESTERKA_DISCLAIMER,
} as const;

/**
 * J. Právní ochrana — stránka /hledani (shrnutí + kontrola: disclaimer nahoře, karty z DB, Esterka orientační).
 */
export const HLEDANI_LEGAL_J = {
  summaryTitle: "Shrnutí",
  pageIntro: "Tahle stránka:",
  notList: ["není katalog", "není leták", "není e-shop"] as const,
  isLead: "👉 je to:",
  isLine: "rozhodovací feed založený na letákových datech",
} as const;

/**
 * Stránka /hledani?q= — rozložení výsledků (top, sponzor, partner, negativní, Premium).
 * Reklamní štítky u ukázkových formátů doplňte o reálná data z backendu.
 */
export const HLEDANI_PAGE = {
  locationShort: "Praha · 5 km",
  chatAria: "Chat s Esterkou (připravujeme)",
  resultsFor: "Výsledky pro",
  micHint: "Hlasové hledání připravujeme",
  topBadge: "TOP NABÍDKA",
  usuallyLabel: "Běžně",
  todayLabel: "Dnes",
  actionLabel: "Akce",
  saveLabel: "Ušetříš",
  sponsoredBadge: "Sponzorováno: Esterka doporučuje!",
  sponsoredFormatNote:
    "Formát ukázky — u placeného umístění bude vždy jasně označeno jako reklama.",
  partnerBadge: "Partner nabídka",
  partnerFormatNote:
    "Formát ukázky — dlouhodobá spolupráce s řetězcem po smluvním napojení.",
  microBubbleWait: "Počkej pár dní… v datech může být výhodněji.",
  detailCta: "Detail",
  sponsoredCta: "Sponzorováno",
  partnerPrimaryCta: "Partner nabídka",
  addToCart: "Přidat do košíku",
  negativePrefix: "Nevyplatí se:",
  negativeButton: "Nevyplatí se",
  premiumTitle: "Esterka ví víc než jen dnešní cenu!",
  premiumBullets: [
    "Kdy koupit výhodněji",
    "Proč počkat",
    "Lepší nabídky v okolí",
  ] as const,
  premiumCta: "Vyzkoušet Premium",
  footerDisclaimer:
    "Ceny a slevy vycházejí z dostupných letákových dat a mohou se lišit podle prodejny, času nákupu a podmínek akce.",
} as const;

/**
 * Stránka /nabidky/[slug] — detail produktu (rozhodovací obrazovka, ne katalog).
 */
export const NABIDKA_DETAIL_PAGE = {
  backLabel: "← Zpět",
  esterkaNav: "Esterka",
  cartAria: "Nákupní košík",
  headerStoreLabel: "Obchod:",
  headerValidityLead: "Platnost akce:",
  decisionSaveLine: (kc: string) => `Ušetříš ${kc}`,
  decisionNoSavingsLine: "Možný rozdíl ceny v datech není k dispozici",
  decisionWaitLine: (days: number) =>
    `když počkáš ${days} ${days === 1 ? "den" : days >= 2 && days <= 4 ? "dny" : "dní"}`,
  decisionWaitLineGeneric: "v datech se může objevit výhodnější nabídka",
  badgeWait: "Počkej",
  badgeBuy: "Kup teď",
  badgeNotWorth: "Nevyplatí se",
  decisionLegalMicro:
    "Uvádíme orientační rozdíl z dostupných letákových dat — ne záruku ceny v prodejně ani budoucího vývoje.",
  priceToday: "Dnes",
  priceInDaysLabel: (n: number) =>
    `Za ${n} ${n === 1 ? "den" : n >= 2 && n <= 4 ? "dny" : "dní"}`,
  priceWithCard: "S kartou",
  priceDiffLine: (kc: string) => `↓ ${kc}`,
  loyaltyExplainer: (storeName: string) => `Platí s ${storeName} Card`,
  loyaltyExplainerGeneric: "Platí s věrnostní kartou řetězce",
  esterkaSaysTitle: "Esterka říká:",
  premiumCardTitle: "Esterka",
  premiumQuoteTemplate: (underKc: string) =>
    `„Tenhle typ nabídky se v datech opakuje. Kupuj orientačně pod ${underKc}.“`,
  premiumQuoteFallback:
    "„V datech se podobné nabídky vracejí — hlubší časování a kontext v Premium.“",
  premiumCta: "Odemknout doporučení Esterky",
  premiumBadge: "PREMIUM",
  premiumMicro: LEGAL_L5_ESTERKA_DISCLAIMER,
  historyTitle: "Historie cen",
  conditionsTitle: "Podmínky akce",
  bottomStripTitle: "Esterka ti pomůže nakoupit chytřeji",
  bottomStripBullets: [
    "upozorní na lepší cenu",
    "poradí kdy nakoupit",
    "optimalizuje košík",
  ] as const,
  bottomStripCta: "Vyzkoušet Premium",
  disclaimerDetail:
    "Uvedené ceny, slevy a časování vycházejí z dostupných letákových dat a podmínek akce. Mohou se lišit podle konkrétní prodejny, času nákupu, věrnostního programu, balení a dostupnosti.",
  compareSimilar: "Porovnat podobné nabídky",
  conditionsValidLine: (date: string) => `Platí uvedené do ${date}`,
  conditionsCardLine: "S věrnostní kartou řetězce",
  conditionsStoreLine:
    "Kanál a prodejna: ověř podle letáku a podmínek prodejce (často jen kamenné prodejny).",
  historyUsualLabel: "Běžná cena:",
  historyTypicalLabel: "Typická sleva v datech:",
  historyRepeatsLabel: "Opakování:",
  historyMissing: "V datech není doplněno",
} as const;

/** Rychlé filtry /hledani — mapují na ?sort=, ?card=, ?timing= */
export const HLEDANI_FILTER_CHIPS = [
  {
    id: "savings",
    sort: "savings_desc" as const,
    label: "Největší úspora",
  },
  { id: "near", sort: "valid_to_asc" as const, label: "Nejblíž" },
  { id: "today", sort: "date_desc" as const, label: "Dnes" },
  {
    id: "soon",
    timing: "soon" as const,
    label: "Za pár dní",
  },
  {
    id: "loyalty",
    card: "loyalty" as const,
    label: "Jen s kartou",
  },
  { id: "nocard", card: "none" as const, label: "Bez karty" },
];

/** Sekce C.3 — karty nabídek na /hledani?q= */
export const HLEDANI_RESULTS_CARDS = {
  sectionHeading: "Nabídkové karty",
  sectionLead:
    "Orientační přehled — kliknutím otevřete detail letákové nabídky.",
  /** Na kartě — L3 zdroj dat (J.) */
  cardMicro: `Orientační údaj — ${LEGAL_L3_DATA_SOURCE}`,
  mainDiffPrefix: "Možný rozdíl ceny až",
  mainDiffNone: "Možný rozdíl ceny v datech není k dispozici",
  statusBuy: { emoji: "🟢", label: "Aktuálně dává smysl řešit" },
  statusWait: { emoji: "🟡", label: "Může se vyplatit počkat" },
  statusNotWorth: { emoji: "🔴", label: "Momentálně méně výhodné" },
  hintBuy: "V tomto výběru mezi výhodnějšími nabídkami",
  hintWait:
    "V datech se může objevit výhodnější nabídka — bez závazného termínu",
  hintNotWorth: "V porovnání s podobnými může být méně výrazná",
} as const;

export const HOME_ESTERKA_PREVIEW = {
  title: "Esterka má pro vás doporučení",
  quote: "„U některých položek se může vyplatit počkat na další nabídku.“",
  lockCta: "Zobrazit konkrétní doporučení",
  micro: LEGAL_L5_ESTERKA_DISCLAIMER,
} as const;

export const HOME_NABIDKOVA_KARTA = {
  title: "Souhrn sledovaných nabídek",
  /** Dynamické číslo v UI; v CTR ukázka: 182 Kč — viz `NABIDKOVA_KARTA_STRUCTURE_C.mainKpi` */
  lineLabel:
    "Orientační rozdíl při zohlednění dostupných letákových nabídek",
  cta: "Otevřít Nabídkovou kartu →",
} as const;

/**
 * 4. Nabídková karta (/nabidkova-karta) — centrální rozhodování (ne košík, ne checklist).
 */
export const NABIDKOVA_KARTA_PAGE = {
  /** A. Cíl stránky */
  goal: {
    sectionTitle: "Cíl stránky",
    intro: "Uživatel musí odejít s pocitem:",
    feelings: [
      "„Vím, kdy má smysl to řešit“",
      "„Vidím orientační rozdíl“",
      "„Nemusím přemýšlet“",
    ],
    notIntro: "⚠️ Není to:",
    notList: ["seznam položek", "checklist", "klasický košík"] as const,
    isLead: "👉 Je to:",
    isLine: "rozhodovací panel nad letákovými nabídkami",
  },
} as const;

/** B. URL + SEO — stránka `/nabidkova-karta` (title + meta description). */
export const NABIDKOVA_KARTA_SEO = {
  title: "Přehled sledovaných nabídek a orientační rozdíly | Šetřík",
  description:
    "Přehled sledovaných položek z letákových nabídek. Šetřík zobrazuje orientační rozdíly v cenách a pomáhá se zorientovat v dostupných nabídkách.",
} as const;

/**
 * E. UX principy — `/nabidkova-karta` musí působit klidně a řízeně (ne jako tabulka ani kalkulačka).
 */
export const NABIDKOVA_KARTA_UX_E = {
  mustFeel: [
    "klid",
    "kontrola",
    "jistota",
    "„někdo to řeší za mě“",
  ],
  forbidden: ["chaos", "tabulka", "kalkulačka", "složité filtry"],
  required: [
    "velké číslo (KPI)",
    "jednoduché statusy",
    "minimum textu",
    "jasný další krok",
  ],
} as const;

/**
 * F. Co jsme změnili — původní pojmy → nové (Nabídková karta a související copy).
 * „Až X Kč“: X = dynamická částka v UI (viz hlavní KPI).
 */
export const NABIDKOVA_KARTA_RENAME_F = {
  pairs: [
    { from: "Košík", to: "Nabídková karta" },
    { from: "Ušetříš", to: "Rozdíl v dostupných datech až X Kč" },
    { from: "Kup", to: "Dává smysl řešit" },
    { from: "Nevyplatí se", to: "Méně výhodné" },
    { from: "Rozhodnutí", to: "Doporučení" },
  ],
} as const;

/**
 * G. Právní ochrana — `/nabidkova-karta`: orientační údaje z dat, bez slibů a bez garance ceny.
 * Klíčový moment: uživatel vidí hodnotu a začíná chápat Premium. Shrnutí: ne košík — osobní přehled výhodnosti z letáků.
 */
export const NABIDKOVA_KARTA_LEGAL_G = {
  mustConvey: ["orientační rozdíl", "na základě dat"] as const,
  mustNever: ["žádné sliby", "žádná garance ceny"] as const,
  keyMoment:
    "Uživatel vidí hodnotu a zároveň začíná chápat Premium.",
  summary: {
    title: "Shrnutí",
    notCart: "Nabídková karta není košík.",
    isLead: "👉 Je to:",
    isLine: "osobní přehled výhodnosti položek z letáků",
  },
} as const;

/**
 * C. Struktura stránky `/nabidkova-karta` — hlavní karta, řádky, Esterka Premium, CTA, preview scénářů.
 * Statusy řádků odpovídají `HLEDANI_RESULTS_CARDS`; žádné „koupit“ / garance ceny.
 */
export const NABIDKOVA_KARTA_STRUCTURE_C = {
  mainKpi: {
    title: "Souhrn sledovaných nabídek",
    sub: `Orientační rozdíl — ${LEGAL_L3_DATA_SOURCE}`,
    micro: "Vyhodnoceno z databáze Šetříku",
  },
  listIntro: "Každá položka = jedna nabídková karta",
  item: {
    micro: LEGAL_L3_DATA_SOURCE_SENTENCE,
    viewDetail: "Zobrazit detail",
    removeWatch: "Odebrat ze sledování",
  },
  esterkaPremium: {
    title: "Esterka navrhuje další krok",
    quote:
      "„Při zohlednění dostupných nabídek může dávat smysl rozdělit řešení položek do více dní.“",
    quoteAlt:
      "„U části položek se podle databáze může objevit výhodnější nabídka v následujícím období.“",
    lockCta: "Zobrazit doporučení Esterky",
    /** CTR D / UI — L5 */
    micro: LEGAL_L5_ESTERKA_DISCLAIMER,
  },
  cta: {
    primary: "Zobrazit možnosti řešení",
    secondary: "Sledovat další vývoj nabídek",
  },
  scenariosPreview: {
    title: "Možné varianty řešení",
    hint: "Detail až na další obrazovce",
    cards: [
      {
        emoji: "🟢",
        label: "Nejnižší rozdíl",
        amount: formatDiffAmountLabel(312),
      },
      {
        emoji: "🟡",
        label: "Jednodušší varianta",
        amount: formatDiffAmountLabel(254),
      },
      {
        emoji: "🔵",
        label: "Okamžité řešení",
        amount: formatDiffAmountLabel(0),
      },
    ],
  },
} as const;

/**
 * UI stránky `/nabidkova-karta` — „košík“ jako nákupní strategie (marketingové KPI bez právní řeči v hlavním bloku).
 */
export const NABIDKOVA_KOSIK_PAGE = {
  barBack: "← Zpět",
  barTitle: "Košík",
  barEsterka: "Esterka",
  barEsterkaAria: "Esterka — doporučení a Premium",
  kpiSave: (kc: string) => `Ušetříš ${kc}`,
  kpiSaveZero: "Přidej položky — uvidíš, kolik můžeš ušetřit",
  kpiItems: (n: number) => {
    const w =
      n === 1 ? "položka" : n >= 2 && n <= 4 ? "položky" : "položek";
    return `${n} ${w} ve sledování`;
  },
  kpiStatusWait: "🟡 Vyplatí se počkat",
  kpiStatusBuy: "🟢 Vyplatí se jet dnes",
  kpiStatusMix: "🟡 Zvaž timing nákupu",
  scenariosTitle: "Jak nakoupit nejvýhodněji",
  scenarioATag: "SCÉNÁŘ A — DNES",
  scenarioATitle: "Nakoupit dnes",
  scenarioAStatus: "🟢 Rychlé řešení",
  scenarioBTag: "SCÉNÁŘ B — POČKAT",
  scenarioBTitle: "Počkat 3–7 dní",
  scenarioBHighlight: (kc: string) => `🔥 Ušetříš ${kc}`,
  scenarioBStatus: "🟡 Nejvýhodnější",
  scenarioCTag: "SCÉNÁŘ C — ROZDĚLIT",
  scenarioCTitle: "Nakoupit ve 2 obchodech",
  scenarioCStoresFallback: "Lidl + Kaufland",
  scenarioCStatus: "🔵 Kompromis",
  scenarioItemsLine: (n: number) => {
    const w =
      n === 1 ? "položka" : n >= 2 && n <= 4 ? "položky" : "položek";
    return `${n} ${w} v plánu`;
  },
  scenarioSplitUnavailable: "V datech zatím dominuje jeden řetězec",
  esterkaLead: "🤖 Esterka doporučuje",
  esterkaQuoteWait:
    "„Počkej pár dní. Většina položek může vyjít výhodněji v dalších letácích.“",
  esterkaQuoteBuy:
    "„Dnes dává smysl vzít vše v jednom kole — podle aktuálních dat.“",
  esterkaQuoteMix:
    "„Zkombinuj scénáře: část dnes, část až po další akci.“",
  esterkaCta: "🔒 Optimalizovat s Esterkou",
  esterkaMicro: LEGAL_L5_ESTERKA_DISCLAIMER,
  itemsSectionTitle: "Položky v plánu",
  ctaCopyAll: "Přidat vše do košíku",
  ctaWatchEsterka: "Sledovat s Esterkou",
  premiumTitle: "Esterka ti ušetří víc na celém nákupu",
  premiumBullets: [
    "optimalizuje celý košík",
    "upozorní na lepší ceny",
    "doporučí nejlepší čas",
  ] as const,
  premiumCta: "Vyzkoušet Premium",
  kosikDisclaimer:
    "Údaje vycházejí z dostupných letákových dat a podmínek akcí. Mohou se lišit podle konkrétní prodejny, času nákupu, věrnostních programů a dostupnosti.",
  goalDetailsSummary: "Více o účelu této stránky",
  copyListDone: "Seznam zkopírován do schránky",
} as const;

/**
 * D. Nabídková karta — CTR C / CTR V (copy-ready, ukázka hlavní blok + položka + Esterka).
 */
export const NABIDKOVA_KARTA_CTR_C = {
  mainBlock: [
    NABIDKOVA_KARTA_STRUCTURE_C.mainKpi.title,
    formatDiffAmountLabel(182),
    NABIDKOVA_KARTA_STRUCTURE_C.mainKpi.sub,
    NABIDKOVA_KARTA_STRUCTURE_C.mainKpi.micro,
  ],
  item: [
    "Sýr Apetito 45 % · 100 g",
    "Možný rozdíl ceny až 40 Kč",
    HLEDANI_RESULTS_CARDS.statusWait.label,
    HLEDANI_RESULTS_CARDS.hintWait,
    "Kaufland · Praha 4",
    NABIDKOVA_KARTA_STRUCTURE_C.item.micro,
  ],
  esterka: [
    NABIDKOVA_KARTA_STRUCTURE_C.esterkaPremium.title,
    NABIDKOVA_KARTA_STRUCTURE_C.esterkaPremium.quote,
    `🔒 ${NABIDKOVA_KARTA_STRUCTURE_C.esterkaPremium.lockCta}`,
    NABIDKOVA_KARTA_STRUCTURE_C.esterkaPremium.micro,
  ],
} as const;

export const HOME_EDUKACE = {
  title: "Jak Šetřík funguje",
  p1: "Šetřík porovnává veřejně dostupné letákové nabídky a vytváří orientační přehled cenových rozdílů.",
  p2: "Údaje vycházejí z databáze a mohou se lišit od aktuální situace v prodejně.",
} as const;

export const NABIDKOVA_KARTA_CTR_V = {
  ...NABIDKOVA_KARTA_CTR_C,
  edukaceParagraphs: [HOME_EDUKACE.p1, HOME_EDUKACE.p2],
} as const;

/**
 * Stránka výsledků (/hledani?q=) — CTR C / CTR V (copy-ready, ukázka „Sýr Apetito“).
 * Hodnoty odpovídají `HOME_SEARCH_PAGE_HEADER`, `HLEDANI_QUICK_SUMMARY`, kartám a Esterce v UI.
 */
export const HLEDANI_CTR_EXAMPLE_QUERY = "Sýr Apetito" as const;

export const HLEDANI_CTR_C = {
  header: [
    `Výsledky pro: „${HLEDANI_CTR_EXAMPLE_QUERY}“`,
    HOME_SEARCH_PAGE_HEADER.sub,
    HOME_SEARCH_PAGE_HEADER.microDisclaimer,
  ],
  summary: [
    HLEDANI_QUICK_SUMMARY.title,
    formatDiffAmountLabel(40),
    HLEDANI_QUICK_SUMMARY.foot,
  ],
  card: [
    "Sýr Apetito 45 % · 100 g",
    "Možný rozdíl ceny až 40 Kč",
    `${HLEDANI_RESULTS_CARDS.statusWait.emoji} ${HLEDANI_RESULTS_CARDS.statusWait.label}`,
    HLEDANI_RESULTS_CARDS.hintWait,
    "Kaufland · Praha 4",
    HLEDANI_RESULTS_CARDS.cardMicro,
  ],
  esterka: [
    HLEDANI_ESTERKA.topTitle,
    HLEDANI_ESTERKA.topQuote,
    `🔒 ${HLEDANI_ESTERKA.topCta}`,
    HLEDANI_ESTERKA.topMicro,
  ],
  legalJ: [
    HLEDANI_LEGAL_J.summaryTitle,
    HLEDANI_LEGAL_J.pageIntro,
    ...HLEDANI_LEGAL_J.notList,
    `${HLEDANI_LEGAL_J.isLead} ${HLEDANI_LEGAL_J.isLine}`,
  ],
} as const;

export const HLEDANI_CTR_V = {
  ...HLEDANI_CTR_C,
  edukaceParagraphs: [HOME_EDUKACE.p1, HOME_EDUKACE.p2],
} as const;

/**
 * CTR C / CTR V — kompletní bloky pro dokumentaci / copy-paste (stejné jako UI).
 */
export const HOME_CTR_C = {
  terminologyChangeI: HOME_TERMINOLOGY_I.pairs,
  mainKpi: [
    HOME_MAIN_KPI.title,
    formatDiffAmountLabel(412),
    HOME_MAIN_KPI.sub,
    HOME_MAIN_KPI.foot,
  ],
  search: [HOME_SEARCH.placeholder, HOME_SEARCH.hint],
  esterka: [
    HOME_ESTERKA_PREVIEW.title,
    HOME_ESTERKA_PREVIEW.quote,
    `🔒 ${HOME_ESTERKA_PREVIEW.lockCta}`,
    HOME_ESTERKA_PREVIEW.micro,
  ],
  nabidkovaKarta: [
    HOME_NABIDKOVA_KARTA.title,
    `${HOME_NABIDKOVA_KARTA.lineLabel}: ${formatDiffAmountLabel(182)}`,
    HOME_NABIDKOVA_KARTA.cta,
  ],
  nabidkovaKartaPageA: [
    NABIDKOVA_KARTA_PAGE.goal.sectionTitle,
    NABIDKOVA_KARTA_PAGE.goal.intro,
    ...NABIDKOVA_KARTA_PAGE.goal.feelings,
    NABIDKOVA_KARTA_PAGE.goal.notIntro,
    ...NABIDKOVA_KARTA_PAGE.goal.notList,
    `${NABIDKOVA_KARTA_PAGE.goal.isLead} ${NABIDKOVA_KARTA_PAGE.goal.isLine}`,
  ],
  nabidkovaKartaSeo: [NABIDKOVA_KARTA_SEO.title, NABIDKOVA_KARTA_SEO.description],
  edukace: [HOME_EDUKACE.title, HOME_EDUKACE.p1, HOME_EDUKACE.p2],
  footer: HOME_FOOTER_DISCLAIMER,
} as const;

export const HOME_CTR_V = {
  ...HOME_CTR_C,
  edukaceParagraphs: [HOME_EDUKACE.p1, HOME_EDUKACE.p2],
} as const;

/**
 * Premium paywall — Esterka: hodnota před platbou, tři kontexty zobrazení, bez slibů a garancí.
 * A–G + jedna věta; CTR odvozen z `structure`.
 */
export const PREMIUM_PAYWALL_ESTERKA = {
  goal: {
    outcomes: [
      "neodradit",
      "ukázat hodnotu",
      "přirozeně převést na placení",
    ],
    constraints: [
      "právně bezpečné",
      "žádné sliby",
      "wow efekt",
    ],
  },
  /** A. Hlavní princip */
  principleA: {
    rule: "Uživatel musí nejdřív VIDĚT hodnotu, pak teprve platit",
    wrongExample: "Kup Premium",
    rightExample: "Tady je rozdíl… chceš vidět proč?",
  },
  /** B. Kde se zobrazí (ne samostatná úvodní stránka) */
  placementB: {
    notAsFirstScreen: true,
    moments: [
      "Detail nabídky",
      "Nabídková karta",
      "Scénáře (největší moment)",
    ] as const,
  },
  /** C. Struktura paywallu */
  structure: {
    header: {
      title: "Esterka vysvětlí, co se vyplatí sledovat",
      sub:
        "Na základě dostupných letákových dat nabízí orientační doporučení a přehled vývoje nabídek",
      avoidInSub: ["AI hype", "nejlepší", "garantuje"],
    },
    valueMain: {
      headline:
        "Získejte přehled, kdy může dávat smysl řešit jednotlivé nabídky",
      bullets: [
        "orientační vývoj nabídek v čase",
        "vysvětlení rozdílů mezi variantami",
        "přehled, které položky sledovat později",
        "doporučení založené na databázi",
      ] as const,
    },
    teaser: {
      blurredSample:
        "U této položky se podle databáze opakuje výhodnější nabídka v pravidelných intervalech…",
      lockCta: "Odemknout celý přehled",
    },
    price: {
      line: "79 Kč / měsíc",
      sub:
        "Získáte přístup k rozšířenému přehledu a doporučením Esterky",
      socialProofAllowed:
        "Mnoho uživatelů využívá pro lepší přehled nad nabídkami",
      avoid: ["ušetříš 500 Kč", "garantujeme návratnost"],
    },
    cta: {
      primary: "Získat přístup k Esterce",
      secondary: "Pokračovat bez rozšířeného přehledu",
      alwaysOfferNo: true,
    },
    trust: {
      lines: [
        "Esterka pracuje s dostupnými letákovými daty a poskytuje orientační doporučení.",
        "Nejedná se o závazné informace ani garanci budoucích cen.",
      ] as const,
    },
  },
  /** E. Kdy ukázat (strategicky) */
  timingE: [
    {
      place: "Detail nabídky",
      note: "nejlepší moment — konkrétní věc, vidí hodnotu",
    },
    {
      place: "Nabídková karta",
      note: "druhý nejlepší — součet, optimalizace",
    },
    {
      place: "Scénáře",
      note: "nejsilnější — rozdíl variant, chce vysvětlení",
    },
  ] as const,
  /** F. Kritické chyby */
  neverF: [
    "Paywall hned po vstupu",
    "Agresivní marketing",
    "„ušetříš X Kč“",
    "„nejlepší ceny“",
    "„AI rozhodne za tebe“",
  ] as const,
  /** G. FREE vs PREMIUM náhled (viz též `PREMIUM_PRICING_P.p3Teaser`) */
  hackG: {
    freeSample: "Může se vyplatit počkat",
    premiumUnlock: "protože v datech se opakuje…",
  },
  /** Shrnutí + jedna věta */
  summary: {
    mustBe: [
      "přirozený",
      "navázaný na akci",
      "založený na zvědavosti",
      "právně bezpečný",
    ] as const,
    pitch:
      "Neprodáváš Premium. Prodáváš klid, vysvětlení a jistotu — bez slibů.",
  },
} as const;

/**
 * D. CTR C — copy-ready bloky (stejné jako ve specifikaci).
 */
export const PREMIUM_PAYWALL_ESTERKA_CTR_C = {
  header: [
    PREMIUM_PAYWALL_ESTERKA.structure.header.title,
    PREMIUM_PAYWALL_ESTERKA.structure.header.sub,
  ],
  value: [
    PREMIUM_PAYWALL_ESTERKA.structure.valueMain.headline,
    ...PREMIUM_PAYWALL_ESTERKA.structure.valueMain.bullets.map((b) => `• ${b}`),
  ],
  teaser: [
    `„${PREMIUM_PAYWALL_ESTERKA.structure.teaser.blurredSample}“`,
    `🔒 ${PREMIUM_PAYWALL_ESTERKA.structure.teaser.lockCta}`,
  ],
  price: [
    PREMIUM_PAYWALL_ESTERKA.structure.price.line,
    PREMIUM_PAYWALL_ESTERKA.structure.price.sub,
  ],
  cta: [
    PREMIUM_PAYWALL_ESTERKA.structure.cta.primary,
    PREMIUM_PAYWALL_ESTERKA.structure.cta.secondary,
  ],
  disclaimer: [...PREMIUM_PAYWALL_ESTERKA.structure.trust.lines],
} as const;

export const PREMIUM_PAYWALL_ESTERKA_CTR_V = {
  ...PREMIUM_PAYWALL_ESTERKA_CTR_C,
  edukaceParagraphs: [HOME_EDUKACE.p1, HOME_EDUKACE.p2],
} as const;

/**
 * P. Pricing — definice hodnoty Premium, ceny, trial, CTA, tón a framing (P1–P8).
 * Paywall jen na detailu, Nabídkové kartě a scénářích — viz `PREMIUM_PAYWALL_ESTERKA.placementB`.
 */
export const PREMIUM_PRICING_P = {
  /** P1 — co prodáváme */
  p1ValueDefinition: "Premium = kontext + vysvětlení",
  /** P2 — kde smí být paywall (stejné tři kontexty jako u paywallu) */
  p2PaywallTriggers: [
    "Detail nabídky",
    "Nabídková karta",
    "Scénáře",
  ] as const,
  /** P3 — teaser: FREE vs PREMIUM (odkaz na `PREMIUM_PAYWALL_ESTERKA.hackG`) */
  p3Teaser: {
    free: "Může se vyplatit počkat",
    premium: "protože v datech se opakuje…",
  },
  /** P4 — startová cena (Kč / měsíc) + varianty pro testy */
  p4PriceKc: {
    launch: 79,
    testVariants: [59, 99] as const,
  },
  /** P5 — zkušební období */
  p5Trial: "3 dny zdarma",
  /** P6 — CTA: ne „koupit“, ano „získat přístup“ (primární tlačítko v paywallu) */
  p6Cta: {
    forbidden: ["koupit"] as const,
    primaryPattern: "získat přístup",
  },
  /** P7 — tón komunikace */
  p7Tone: ["orientační", "databáze", "žádná garance"] as const,
  /** P8 — rámování hodnoty (ne úspora) */
  p8Framing: {
    forbidden: ["ušetříš"] as const,
    preferred: ["lepší přehled", "orientace v datech"] as const,
  },
} as const;
