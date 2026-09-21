import {
  SPONSORED_DISCLOSURE_LABEL,
  SPONSORED_DISCLOSURE_NOTE,
  SPONSORED_SEARCH_BADGE,
} from "@/lib/homepage/sponsored/sponsoredDisclosure";
import {
  OFFER_FRESHNESS_LABEL_COMING_SOON,
  OFFER_FRESHNESS_LABEL_NEW_IN_PROMO,
  OFFER_FRESHNESS_LABEL_TODAY,
} from "@/lib/offerFreshnessLabelCopy";
import {
  FEED_SEARCH_DETAIL_CTA,
  OFFER_CARD_CTA_ADDED,
  OFFER_CARD_CTA_ADD_TO_LIST,
  OFFER_CARD_CTA_IN_LIST,
  OFFER_CARD_CTA_VIEW_DETAIL,
} from "@/lib/offerCardCtaCopy";
import { OFFER_SAVES_BADGE_LABEL_MOST_SAVED } from "@/lib/offerSavesBadgeLabelCopy";
import {
  OFFER_URGENCY_BADGE_LABEL_ENDS_SOON,
  OFFER_URGENCY_BADGE_LABEL_ENDS_TODAY,
  OFFER_URGENCY_BADGE_LABEL_ENDS_TOMORROW,
} from "@/lib/offerUrgencyBadgeLabelCopy";
import { TRENDING_CONTEXT_LABEL_CURRENTLY_POPULAR } from "@/lib/trendingContextLabelCopy";

export type ContentDefinition = {
  key: string;
  defaultValue: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  searchKeywords?: string[];
};

export const CONTENT_DEFINITIONS = [
  {
    key: "home.meta.title",
    defaultValue: "Prehled letakovych nabidek a aktualnich akci | Setrik",
    seoTitle: "Prehled letakovych nabidek a aktualnich akci | Setrik",
    seoDescription:
      "Sledujeme aktualni letakove nabidky napric obchody a pomahame se orientovat v akcich na jednom miste.",
    seoKeywords: ["letaky", "slevy", "prehled", "Setrik"],
  },
  {
    key: "home.meta.description",
    defaultValue:
      "Sledujeme aktualni letakove nabidky napric obchody a pomahame se orientovat v akcich na jednom miste.",
  },
  { key: "home.nav.title", defaultValue: "Domu" },
  { key: "home.landing.hero_title", defaultValue: "Šetřete až 8 000 Kč měsíčně na vašich nákupech!" },
  { key: "home.landing.hero_subtitle", defaultValue: "Porovnejte aktuální letákové nabídky a plánujte nákup chytřeji." },
  { key: "home.landing.hero_cta", defaultValue: "Prohlédnout nabídky" },
  { key: "home.landing.feed_title", defaultValue: "Aktuální nabídky" },
  { key: "home.landing.feed_lead", defaultValue: "Orientanční přehled aktuálních letákových nabídek." },
  { key: "home.landing.footer_note", defaultValue: "Nabídky mají orientační charakter a mohou se lišit podle konkrétní prodejny." },
  { key: "home.loading", defaultValue: "Nacitam produkty..." },
  { key: "home.filters.title", defaultValue: "Nakupni brozury a slevy" },
  {
    key: "home.filters.subtitle",
    defaultValue:
      "Vidis fotku, cenu pred slevou, cenu po sleve, usporu i informaci, jestli je akce s kartou.",
  },
  { key: "home.filters.search_placeholder", defaultValue: "Hledat produkt nebo znacku" },
  { key: "home.filters.store_all", defaultValue: "Vsechny obchody" },
  { key: "home.filters.sort.relevance_desc", defaultValue: "Výchozí pořadí v datech" },
  { key: "home.filters.sort.savings_desc", defaultValue: "Rozdíl ceny v datech (sestupně)" },
  { key: "home.filters.sort.name_asc", defaultValue: "Název A–Z" },
  { key: "home.filters.sort.price_after_asc", defaultValue: "Cena po slevě v datech (vzestupně)" },
  { key: "home.filters.sort.price_after_desc", defaultValue: "Cena po slevě v datech (sestupně)" },
  { key: "home.filters.sort.valid_to_asc", defaultValue: "Platnost akce (nejdříve)" },
  { key: "home.filters.sort.store_asc", defaultValue: "Obchod A–Z" },
  { key: "home.filters.sort.newest", defaultValue: "Nejnovější v datech" },
  { key: "home.filters.card_only", defaultValue: "Jen se zakaznickou kartou" },
  { key: "home.filters.photo_only", defaultValue: "Jen s fotkou" },
  { key: "home.filters.original_only", defaultValue: "Jen s puvodni cenou" },
  { key: "home.filters.apply", defaultValue: "Pouzit filtry" },
  { key: "home.filters.reset", defaultValue: "Reset" },
  {
    key: "home.filters.empty",
    defaultValue:
      'Nic neodpovida zvolenym filtrum. Zkus vypnout "Jen s fotkou" nebo "Jen s puvodni cenou".',
  },
  { key: "home.card.no_image", defaultValue: "Bez fotky" },
  { key: "home.card.card_badge", defaultValue: "S kartou" },
  { key: "home.card.no_card", defaultValue: "Nabidka bez karty" },
  { key: "home.card.card_price_note", defaultValue: "Cena plati s vernostni kartou" },
  { key: "offer.card.price_primary_label", defaultValue: "Hlavni cena" },
  { key: "offer.card.price_with_card_label", defaultValue: "Cena s kartou" },
  { key: "offer.card.price_after_sale_label", defaultValue: "Cena po sleve" },
  { key: "offer.card.price_without_card_label", defaultValue: "Nabidka bez karty" },
  { key: "offer.card.image_placeholder_label", defaultValue: "Bez obrazku" },
  { key: "offer.card.valid_until_short_label", defaultValue: "do {date}" },
  { key: "offer.card.validity_until_label", defaultValue: "Plati do {date}" },
  { key: "offer.card.validity_from_label", defaultValue: "Plati od {date}" },
  { key: "offer.card.validity_range_label", defaultValue: "Plati od {from} do {to}" },
  { key: "offer.card.badge_loyalty_label", defaultValue: "S vernostni kartou" },
  { key: "offer.card.badge_sale_fallback_label", defaultValue: "Akce" },
  { key: "offer.card.badge_default_label", defaultValue: "Nabidka" },
  { key: "offer.card.savings_prefix_label", defaultValue: "Orientacni uspora" },
  { key: "offer.card.price_missing_label", defaultValue: "Cena neni uvedena" },
  { key: "offer.card.regular_price_prefix_label", defaultValue: "Bezna cena" },
  { key: "offer.card.regular_price_missing_label", defaultValue: "Bezna cena neni uvedena" },
  { key: "offer.card.loyalty_line_label", defaultValue: "Cena s kartou" },
  { key: "offer.card.unit_price_missing_label", defaultValue: "Jednotkova cena neni uvedena" },
  { key: "offer.card.validity_missing_label", defaultValue: "Platnost neni uvedena" },
  { key: "offer.freshness.label_today", defaultValue: OFFER_FRESHNESS_LABEL_TODAY },
  {
    key: "offer.freshness.label_new_in_promo",
    defaultValue: OFFER_FRESHNESS_LABEL_NEW_IN_PROMO,
  },
  {
    key: "offer.freshness.label_coming_soon",
    defaultValue: OFFER_FRESHNESS_LABEL_COMING_SOON,
  },
  { key: "offer.urgency.badge.ends_today", defaultValue: OFFER_URGENCY_BADGE_LABEL_ENDS_TODAY },
  {
    key: "offer.urgency.badge.ends_tomorrow",
    defaultValue: OFFER_URGENCY_BADGE_LABEL_ENDS_TOMORROW,
  },
  { key: "offer.urgency.badge.ends_soon", defaultValue: OFFER_URGENCY_BADGE_LABEL_ENDS_SOON },
  {
    key: "offer.saves.badge.most_saved",
    defaultValue: OFFER_SAVES_BADGE_LABEL_MOST_SAVED,
  },
  { key: "offer.card.cta.view_detail", defaultValue: OFFER_CARD_CTA_VIEW_DETAIL },
  { key: "offer.card.cta.add_to_list", defaultValue: OFFER_CARD_CTA_ADD_TO_LIST },
  { key: "offer.card.cta.in_list", defaultValue: OFFER_CARD_CTA_IN_LIST },
  { key: "offer.card.cta.added", defaultValue: OFFER_CARD_CTA_ADDED },
  { key: "home.nav.search", defaultValue: "Hledat" },
  { key: "home.nav.cart", defaultValue: "Kosik" },
  { key: "home.nav.plan", defaultValue: "Plan" },
  {
    key: "prehled.meta.title",
    defaultValue: "Prehled nabidek | Setrik",
    seoTitle: "Prehled nabidek | Setrik",
    seoDescription:
      "Kartovy prehled platnych nabidek se sledovanim produktu, orientacni usporou a exportem.",
  },
  {
    key: "prehled.meta.description",
    defaultValue:
      "Kartovy prehled platnych nabidek se sledovanim produktu, orientacni usporou a exportem.",
  },
  { key: "prehled.title", defaultValue: "Setrik" },
  {
    key: "prehled.subtitle",
    defaultValue: "Databaze ukazuje platne nabidky - orientacni prehled, ne zaruka ceny",
  },
  { key: "prehled.section.offers", defaultValue: "Nabidky" },
  { key: "prehled.section.table", defaultValue: "Tabulka" },
  { key: "prehled.section.premium", defaultValue: "Rozšířený přehled" },
  { key: "prehled.section.premium_subtitle", defaultValue: "Další souvislosti z letákových dat" },
  { key: "prehled.empty", defaultValue: "Zadne nabidky k zobrazeni" },
  {
    key: "prehled.warn.unconfigured",
    defaultValue:
      "Nabidky jsou docasne nedostupne - zkontrolujte environment variables v hostingu.",
  },
  {
    key: "prehled.esterka.default_message",
    defaultValue:
      "Tady mas jen nabidky, ktere jeste plati - co uz po datu skoncilo, schvalne neukazujeme.",
  },
  {
    key: "prehled.esterka.default_tip",
    defaultValue:
      "Tlacitkem Pridat do Nabidkove karty pridas konkretni nabidku - trideni podle kategorie nebo obchodu je na strance Nabidkova karta.",
  },
  { key: "admin.editor.title", defaultValue: "Produktova a editacni vrstva" },
  {
    key: "admin.editor.subtitle",
    defaultValue:
      "Sprava textu, SEO, synonym, matching pravidel, obrazku, overrides a review queue.",
  },
  { key: "chrome.nav.home", defaultValue: "Domu" },
  { key: "chrome.nav.deals", defaultValue: "Akce" },
  { key: "chrome.nav.shopping_list", defaultValue: "Nákupní seznam" },
  { key: "chrome.nav.shopping_plan", defaultValue: "Plán nákupu" },
  { key: "chrome.nav.search", defaultValue: "Hledani" },
  { key: "chrome.nav.map", defaultValue: "Mapa" },
  { key: "chrome.nav.options", defaultValue: "Moznosti" },
  { key: "chrome.nav.beans", defaultValue: "Zrnka" },
  { key: "chrome.nav.admin", defaultValue: "Administrator" },
  { key: "chrome.nav.aria", defaultValue: "Hlavni navigace" },
  { key: "chrome.db.connected", defaultValue: "DB pripojena" },
  { key: "chrome.db.disconnected", defaultValue: "DB nepripojena" },
  {
    key: "chrome.db.connected_title",
    defaultValue: "Promenne Supabase jsou nastavene",
  },
  {
    key: "chrome.db.disconnected_title",
    defaultValue: "Chybi verejna Supabase URL nebo anonymni klic v runtime konfiguraci",
  },
  { key: "chrome.auth.sign_in", defaultValue: "Prihlasit" },
  { key: "chrome.auth.sign_out", defaultValue: "Odhlasit" },
  { key: "chrome.footer.legal_label", defaultValue: "Podminky uzivani" },
  {
    key: "chrome.footer.note",
    defaultValue:
      "Sluzba Setrik zobrazuje orientacni prehledy z letakovych dat. Uplne zneni prav a povinnosti uzivatele i provozovatele je v dokumentu Podminky uzivani.",
  },
  {
    key: "chrome.nav.items",
    defaultValue:
      '[{"id":"home","label":"Domů","href":"/","enabled":true,"order":1,"placement":"main"},{"id":"deals","label":"Akce","href":"/akce","enabled":true,"order":2,"placement":"main"},{"id":"shopping_list","label":"Nákupní seznam","href":"/muj-nakupni-seznam","enabled":true,"order":3,"placement":"main"},{"id":"shopping_plan","label":"Plán nákupu","href":"/plan-nakupu","enabled":true,"order":4,"placement":"main"},{"id":"beans","label":"Zrnka","href":"/zrnka","enabled":true,"order":5,"placement":"main"}]',
  },
  {
    key: "chrome.footer.items",
    defaultValue:
      '[{"id":"legal","label":"Podmínky užívání","href":"/podminky","enabled":true,"order":1,"placement":"footer"}]',
  },
  {
    key: "home.blocks",
    defaultValue:
      '{"version":1,"blocks":[{"id":"hero","type":"hero","enabled":true,"order":1,"title":"Šetřete až 8 000 Kč měsíčně na vašich nákupech!","subtitle":"Porovnejte aktuální letákové nabídky a plánujte nákup chytřeji.","ctaLabel":"Prohlédnout nabídky","ctaHref":"/hledani","highlighted":false,"sponsored":false},{"id":"feed","type":"feed","enabled":true,"order":2,"title":"Aktuální nabídky","subtitle":"Orientační přehled aktuálních letákových nabídek.","highlighted":false,"sponsored":false},{"id":"sponsored_products","type":"sponsored","enabled":false,"order":3,"title":"Sponzorované produkty","subtitle":"Placená zvýraznění aktuálních nabídek.","highlighted":false,"sponsored":true},{"id":"footer_note","type":"note","enabled":true,"order":4,"text":"Nabídky mají orientační charakter a mohou se lišit podle konkrétní prodejny.","highlighted":false,"sponsored":false}]}',
  },
  {
    key: "home.offer_order",
    defaultValue: JSON.stringify({ version: 1, offerIds: [] }),
  },
  {
    key: "site.settings",
    defaultValue:
      '{"name":"Šetřík","description":"Sledujeme aktuální letákové nabídky napříč obchody a pomáháme se orientovat v akcích na jednom místě.","contactEmail":"","legalHref":"/podminky","logoUrl":"","faviconUrl":"","defaultShareImageUrl":""}',
  },
  { key: "feed.loading", defaultValue: "Nacitam nabidky..." },
  {
    key: "feed.results.section_heading",
    defaultValue: "Nabidkove karty",
  },
  {
    key: "feed.results.section_lead",
    defaultValue:
      "Orientacni prehled - kliknutim otevres detail letakove nabidky.",
  },
  { key: "feed.count.label_prefix", defaultValue: "V tomto vyberu:" },
  { key: "feed.count.limit_suffix", defaultValue: "(limit dotazu 200)" },
  {
    key: "feed.empty.no_db",
    defaultValue: "Bez databaze feed nenabereme - zkontroluj pripojeni.",
  },
  {
    key: "feed.db_banner",
    defaultValue:
      "Nabidky jsou docasne nedostupne - zkontrolujte environment variables v hostingu.",
  },
  {
    key: "feed.empty.search",
    defaultValue:
      "Pro tohle hledani nemame v datech zadnou nabidku - zkus jiny dotaz nebo pockej na dalsi letaky.",
  },
  {
    key: "feed.empty.default",
    defaultValue:
      "Zadej vyraz vyse - uvidis aktualni letakove nabidky, ve kterych dava smysl se zorientovat.",
  },
  { key: "feed.footer.admin", defaultValue: "Nastroje (admin)" },
  { key: "feed.footer.health", defaultValue: "API health" },
  { key: "feed.footer.csv", defaultValue: "CSV (aktualni vyber)" },
  { key: "feed.footer.terms", defaultValue: "Podminky uzivani" },
  {
    key: "feed.search.header_prefix",
    defaultValue: "Vysledky pro:",
  },
  {
    key: "feed.search.header_sub",
    defaultValue: "Prehled dostupnych letakovych nabidek v databazi",
  },
  {
    key: "feed.search.header_micro",
    defaultValue:
      "Udaje maji orientacni charakter a mohou se lisit podle konkretni prodejny.",
  },
  {
    key: "feed.search.input_placeholder",
    defaultValue: "Hledejte polozku (napr. syr, mleko, maslo)",
  },
  { key: "feed.search.input_label", defaultValue: "Hledat v nabidkach" },
  { key: "feed.search.clear", defaultValue: "Vymazat hledani" },
  { key: "feed.search.results_for", defaultValue: "Vysledky pro" },
  { key: "feed.search.empty_query", defaultValue: "-" },
  { key: "feed.search.mic_hint", defaultValue: "Hlasove hledani pripravujeme" },
  { key: "feed.search.sort_label", defaultValue: "Razeni" },
  { key: "feed.search.sort_hint", defaultValue: "Výchozí: největší orientační rozdíl ceny v datech." },
  { key: "feed.search.submit", defaultValue: "Hledat" },
  { key: "feed.search.section_title", defaultValue: "Vyhledavani" },
  { key: "feed.search.section_label", defaultValue: "Vyhledavani nabidek" },
  {
    key: "feed.search.filter_toolbar",
    defaultValue: "Filtry vysledku",
  },
  { key: "feed.search.filter.savings", defaultValue: "Rozdíl ceny v datech" },
  { key: "feed.search.filter.near", defaultValue: "Platnost (nejdříve)" },
  { key: "feed.search.filter.today", defaultValue: "Nejnovější v datech" },
  { key: "feed.search.filter.soon", defaultValue: "Za par dni" },
  { key: "feed.search.filter.loyalty", defaultValue: "Jen s kartou" },
  { key: "feed.search.filter.none", defaultValue: "Bez karty" },
  { key: "feed.search.bulk.add", defaultValue: "Pridat vybrane nabidky do Nabidkove karty" },
  { key: "feed.search.bulk.watch", defaultValue: "Sledovat vyvoj nabidky" },
  { key: "feed.search.bulk.hint", defaultValue: "Vyber nabidky zaskrtnutim vyse." },
  { key: "feed.search.bulk.region", defaultValue: "Akce s vybranymi nabidkami" },
  { key: "feed.search.card.checkbox", defaultValue: "Vybrat tuto nabidku pro hromadnou akci" },
  { key: "feed.search.card.micro", defaultValue: "Orientacni udaj - na zaklade dostupnych letakovych dat v databazi Setriku" },
  { key: "feed.search.card.main_diff_prefix", defaultValue: "Mozny rozdil ceny az" },
  { key: "feed.search.card.main_diff_none", defaultValue: "Mozny rozdil ceny v datech neni k dispozici" },
  { key: "feed.search.card.status.buy", defaultValue: "Aktualne dava smysl resit" },
  { key: "feed.search.card.status.wait", defaultValue: "Muze se vyplatit pockat" },
  { key: "feed.search.card.status.not_worth", defaultValue: "Momentalne mene vyhodne" },
  { key: "feed.search.card.hint.buy", defaultValue: "V tomto vyberu mezi vyhodnejsimi nabidkami" },
  { key: "feed.search.card.hint.wait", defaultValue: "V datech se muze objevit vyhodnejsi nabidka - bez zavazneho terminu" },
  { key: "feed.search.card.hint.not_worth", defaultValue: "V aktualnich letakovych akcich muze byt mene vyrazna" },
  { key: "feed.search.esterka.between_lead", defaultValue: "Esterka" },
  { key: "feed.search.esterka.between_quote", defaultValue: "Podle databaze se tyto nabidky opakuji." },
  { key: "feed.search.esterka.between_micro", defaultValue: "Doporuceni je orientacni a vychazi z dostupnych dat. Nejde o zavazne tvrzeni ani predpoved." },
  { key: "feed.search.filter_empty", defaultValue: "Pro tento filtr nemame v datech zadnou nabidku - zkus jiny prepinac." },
  {
    key: "feed.search.related_title",
    defaultValue: "Souvisejici hledani",
  },
  {
    key: "discovery.trending.label_currently_popular",
    defaultValue: TRENDING_CONTEXT_LABEL_CURRENTLY_POPULAR,
  },
  {
    key: "feed.search.trending_title",
    defaultValue: TRENDING_CONTEXT_LABEL_CURRENTLY_POPULAR,
  },
  {
    key: "feed.search.category_refine_title",
    defaultValue: "Zuzit podle kategorie",
  },
  {
    key: "feed.search.store_refine_title",
    defaultValue: "Obchody",
  },
  { key: "feed.search.top_badge", defaultValue: "TOP NABIDKA" },
  { key: "feed.search.today_label", defaultValue: "Dnes" },
  { key: "feed.search.usual_label", defaultValue: "Bezne" },
  { key: "feed.search.save_label", defaultValue: "Uspora v datech" },
  { key: "feed.search.action_label", defaultValue: "Akce" },
  { key: "feed.search.sponsored_badge", defaultValue: SPONSORED_SEARCH_BADGE },
  { key: "feed.search.sponsored_note", defaultValue: SPONSORED_DISCLOSURE_NOTE },
  { key: "feed.search.partner_badge", defaultValue: "Partner nabidka" },
  { key: "feed.search.partner_note", defaultValue: "Format ukazky - dlouhodoba spoluprace s retezcem po smluvnim napojeni." },
  { key: "feed.search.micro_wait", defaultValue: "Pockej par dni... v datech muze byt vyhodneji." },
  { key: "feed.search.detail_cta", defaultValue: FEED_SEARCH_DETAIL_CTA },
  { key: "feed.search.sponsored_cta", defaultValue: SPONSORED_DISCLOSURE_LABEL },
  { key: "feed.search.partner_cta", defaultValue: "Partner nabidka" },
  { key: "feed.search.add_to_cart", defaultValue: "Pridat do kosiku" },
  { key: "feed.search.negative_prefix", defaultValue: "Nevyplati se:" },
  { key: "feed.search.negative_button", defaultValue: "Nevyplati se" },
  { key: "feed.detail.eyebrow", defaultValue: "Detail v ramci Hledani" },
  { key: "feed.detail.close", defaultValue: "Zavrit" },
  { key: "feed.detail.close_aria", defaultValue: "Zavrit detail nabidky" },
  { key: "feed.detail.validity_prefix", defaultValue: "Platnost:" },
  { key: "feed.detail.validity_until", defaultValue: "do" },
  { key: "feed.detail.validity_from", defaultValue: "od" },
  { key: "feed.detail.validity_range_separator", defaultValue: "–" },
  { key: "feed.detail.save_label", defaultValue: "Uspora v datech" },
  { key: "feed.detail.wait_days_prefix", defaultValue: "Kdyz pockas" },
  { key: "feed.detail.wait_days_suffix", defaultValue: "dnu" },
  { key: "feed.detail.locality_missing", defaultValue: "Neni uvedena v datech" },
  { key: "feed.detail.validity_missing", defaultValue: "Neni doplneno v datech" },
  { key: "feed.detail.price_today", defaultValue: "Dnes" },
  { key: "feed.detail.price_card", defaultValue: "S kartou" },
  { key: "feed.detail.card_label", defaultValue: "S vernostni kartou retezce" },
  { key: "feed.detail.esterka_title", defaultValue: "Esterka doporucuje" },
  { key: "feed.detail.esterka_premium_title", defaultValue: "Rozšířený přehled Esterky" },
  { key: "feed.detail.esterka_cta", defaultValue: "Zobrazit rozšířený přehled" },
  { key: "feed.detail.history_title", defaultValue: "Historie cen" },
  { key: "feed.detail.history_usual", defaultValue: "Bezne:" },
  { key: "feed.detail.history_typical", defaultValue: "Typicky:" },
  { key: "feed.detail.history_repeats", defaultValue: "Opakovani:" },
  { key: "feed.detail.conditions_title", defaultValue: "Podminky akce" },
  { key: "feed.detail.conditions_card_missing", defaultValue: "V datech neni uvedena podminka karty u teto polozky." },
  { key: "route.mapa.title", defaultValue: "Mapa" },
  {
    key: "route.mapa.description",
    defaultValue:
      "Orientace v nakupu podle letaku: scenare multi-store, trasa, vzdalenost a cas cesty v jednom prehledu.",
  },
  { key: "route.moznosti.title", defaultValue: "Moznosti nakupu" },
  { key: "route.moznosti.description", defaultValue: "Vyber strategii: dnes, pockat, nebo rozdelit nakup. Orientace podle dostupnych letakovych dat." },
  { key: "route.moznosti.h1", defaultValue: "Moznosti reseni nakupu" },
  { key: "route.plan.title", defaultValue: "Vas nakupni plan" },
  { key: "route.plan.summary", defaultValue: "Shrnuti uspor" },
  { key: "route.plan.items", defaultValue: "Polozky v kosiku" },
  { key: "route.plan.back_home", defaultValue: "Zpet na hlavni stranku" },
  { key: "route.plan.legal", defaultValue: "Dulezite upozorneni: Toto je odhad uspor na zaklade aktualne dostupnych nabidek." },
  { key: "route.plan.total_savings_label", defaultValue: "Celkova uspora" },
  { key: "route.plan.baseline_label", defaultValue: "Bezna cena" },
  { key: "route.plan.planned_label", defaultValue: "Planovana cena" },
  { key: "route.plan.table.item", defaultValue: "Polozka" },
  { key: "route.plan.table.store", defaultValue: "Obchod" },
  { key: "route.plan.table.price", defaultValue: "Cena" },
  { key: "route.plan.table.savings", defaultValue: "Uspora" },
  { key: "route.plan.not_found_store", defaultValue: "Nenalezeno" },
  { key: "route.prihlaseni.title", defaultValue: "Prihlaseni" },
  { key: "route.prihlaseni.loading", defaultValue: "Nacitam..." },
  { key: "route.podminky.title", defaultValue: "Podminky uzivani" },
  { key: "route.podminky.description", defaultValue: "Uplne zneni podminek sluzby Setrik." },
  { key: "route.podminky.back", defaultValue: "Zpet na uvod" },
  { key: "route.podminky.updated", defaultValue: "Ucinnost od zverejneni na tomto webu." },
  { key: "route.podminky.summary_title", defaultValue: "Shrnuti" },
  { key: "route.podminky.summary_item_1", defaultValue: "Setrik neni prodejce ani obchodnik." },
  {
    key: "route.podminky.summary_item_2",
    defaultValue:
      "Data v aplikaci nemuseji presne odpovidat aktualni nabidce v prodejne.",
  },
  {
    key: "route.podminky.summary_item_3",
    defaultValue: "Texty a vyhodnoceni jsou orientacni prehledy z letakovych dat.",
  },
  { key: "route.zrnka.title", defaultValue: "Zrnka" },
  { key: "route.zrnka.description", defaultValue: "Sbirej zrnka - demo odmeny v Setriku" },
  { key: "route.admin.title", defaultValue: "Nastroje a API" },
  { key: "route.admin.subtitle", defaultValue: "Prehled cele sady funkci dostupnych v aplikaci Setrik." },
  { key: "route.admin.back", defaultValue: "Zpet na nabidky" },
  { key: "route.admin.pages_title", defaultValue: "Stranky" },
  { key: "route.admin.page.editor_title", defaultValue: "Produktovy editor" },
  { key: "route.admin.page.editor_desc", defaultValue: "content keys, inline editace, SEO, matching, obrazky" },
  { key: "route.admin.page.qa_title", defaultValue: "QA pipeline" },
  { key: "route.admin.page.qa_desc", defaultValue: "validace, duplicity, blokace pred feedem" },
  { key: "route.admin.editor.title", defaultValue: "Produktova a editacni vrstva" },
  { key: "route.admin.editor.subtitle", defaultValue: "Sprava content keys, inline editace, obrazku, SEO, synonym, matching override a review queue." },
  { key: "route.admin.editor.search_label", defaultValue: "Globalni admin search" },
  { key: "route.admin.editor.history_label", defaultValue: "Version history a rollback" },
  { key: "home.hero.title", defaultValue: "Setrete" },
  { key: "home.hero.title_accent", defaultValue: "na vasich nakupech" },
  { key: "home.hero.subtitle", defaultValue: "Orientacni prehled - kliknutim otevres detail letakove nabidky." },
  {
    key: "home.hero.cart_placeholder",
    defaultValue: "Vlozte vas nakupni seznam, kazdy radek jedna polozka",
  },
  { key: "home.hero.cart_submit", defaultValue: "Porovnat s letáky v datech" },
  { key: "home.topbar.location_label", defaultValue: "Domu" },
  { key: "home.topbar.savings_label", defaultValue: "Orientační rozdíl v datech" },
  { key: "home.topbar.savings_amount", defaultValue: "—" },
  { key: "home.topbar.location_hint", defaultValue: "Orientacni okoli" },
  { key: "home.topbar.location_demo", defaultValue: "Praha · 5 km" },
  { key: "home.topbar.esterka", defaultValue: "Esterka" },
  { key: "home.topbar.shopping_list", defaultValue: "Nabidkova karta" },
  { key: "home.topbar.items_label", defaultValue: "polozek" },
  { key: "home.shopping_list.title", defaultValue: "Vasa Nabidkova karta" },
  { key: "home.shopping_list.add", defaultValue: "Pridat do Nabidkove karty" },
  { key: "home.shopping_list.remove", defaultValue: "Odebrat z Nabidkove karty" },
  { key: "home.shopping_list.empty", defaultValue: "Nabidkova karta je prazdna" },
  { key: "home.menu.home", defaultValue: "Domu" },
  { key: "home.menu.search", defaultValue: "Hledani" },
  { key: "home.menu.map", defaultValue: "Mapa" },
  { key: "home.menu.options", defaultValue: "Moznosti" },
  { key: "home.menu.solutions", defaultValue: "Reseni" },
  { key: "home.menu.beans", defaultValue: "Zrnka" },
  { key: "home.menu.admin", defaultValue: "Administrator" },
] as const satisfies readonly ContentDefinition[];

const registry = new Map<string, ContentDefinition>(
  CONTENT_DEFINITIONS.map((item) => [item.key, item]),
);

export function getContentDefinition(contentKey: string): ContentDefinition | null {
  return registry.get(contentKey) ?? null;
}

export function getDefaultContentValue(contentKey: string): string {
  return registry.get(contentKey)?.defaultValue ?? contentKey;
}
