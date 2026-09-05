export type SetrikAssistantReply = {
  text: string;
  href?: string;
  linkLabel?: string;
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

function searchReply(query: string): SetrikAssistantReply {
  const clean = query.trim();
  return {
    text: clean
      ? `Tohle neumím spolehlivě vyhodnotit jako pevné pravidlo. Můžu ale rovnou otevřít hledání pro „${clean}“. `
      : "Napište produkt, obchod nebo otázku k nákupnímu seznamu.",
    ...(clean
      ? {
          href: `/hledani?q=${encodeURIComponent(clean)}`,
          linkLabel: "Hledat na Šetříku",
        }
      : {}),
  };
}

export function answerSetrikAssistant(input: string): SetrikAssistantReply {
  const raw = input.trim();
  const text = normalize(raw);
  if (!text) return searchReply("");

  if (includesAny(text, ["ahoj", "dobry den", "cau", "co umis", "pomoc"])) {
    return {
      text: "Pomůžu najít akce, vysvětlit historii ceny, Šetřík skóre, hlídač ceny, nákupní seznam, sdílení a porovnání obchodů. Nepoužívám placenou AI a nevymýšlím ceny.",
    };
  }

  if (includesAny(text, ["historie ceny", "historicka cena", "30 dni", "90 dni", "minimum ceny"])) {
    return {
      text: "Na detailu produktu najdete historii ceny, minimum za 30 a 90 dní a historické minimum. Hodnoty vycházejí z doložených cenových snapshotů.",
      href: "/hledani",
      linkLabel: "Najít produkt",
    };
  }

  if (includesAny(text, ["setrik skore", "skore", "vyhodnost", "vyhodna cena"])) {
    return {
      text: "Šetřík skóre je orientační hodnocení 0–100 založené na aktuální ceně proti doložené historii. Vyšší číslo znamená výhodnější cenu v rámci dostupných dat.",
      href: "/hledani",
      linkLabel: "Porovnat produkt",
    };
  }

  if (includesAny(text, ["hlidac", "hlidat cenu", "upozorni", "notifikace", "oznameni"])) {
    return {
      text: "Na detailu produktu nastavte cílovou cenu v Hlídači ceny. Po povolení oznámení vás Šetřík při další návštěvě upozorní, pokud je limit dosažen. Tato bezplatná verze není serverový Web Push.",
      href: "/hledani",
      linkLabel: "Vybrat produkt",
    };
  }

  if (includesAny(text, ["nakupni seznam", "seznam", "kosik", "co koupit"])) {
    return {
      text: "V nákupním seznamu můžete měnit množství, porovnat nejlevnější jeden obchod i kombinaci dvou obchodů, seznam sdílet odkazem nebo QR kódem.",
      href: "/muj-nakupni-seznam",
      linkLabel: "Otevřít nákupní seznam",
    };
  }

  if (includesAny(text, ["sdilet", "sdileni", "odkaz", "qr", "qr kod"])) {
    return {
      text: "Nákupní seznam lze sdílet odkazem bez účtu. Na stránce seznamu je také QR kód; obsah seznamu je zakódovaný ve sdílecím odkazu.",
      href: "/muj-nakupni-seznam",
      linkLabel: "Sdílet seznam",
    };
  }

  if (includesAny(text, ["nejlevnejsi obchod", "jeden obchod", "2 obchody", "dva obchody", "kombinace obchodu"])) {
    return {
      text: "Šetřík umí pro nákupní seznam spočítat nejlevnější variantu v jednom obchodě i kombinaci maximálně dvou obchodů podle aktuálně dostupných nabídek.",
      href: "/muj-nakupni-seznam",
      linkLabel: "Spočítat nákup",
    };
  }

  if (includesAny(text, ["alternativa", "levnejsi alternativa", "nahrada"])) {
    return {
      text: "Na detailu produktu se mohou zobrazit levnější alternativy ze schválené srovnávací skupiny. Uvidíte jednotkovou cenu i rozdíl v Kč a procentech.",
      href: "/hledani",
      linkLabel: "Najít produkt",
    };
  }

  if (includesAny(text, ["dnes zlevnily", "zlevnilo", "pokles ceny", "nejvic zlevnily"])) {
    return {
      text: "Na homepage se může zobrazit blok Dnes nejvíc zlevnily. Bere jen doložené změny ceny z dnešního dne a omezený vzorek aktuálních produktů kvůli výkonu.",
      href: "/",
      linkLabel: "Zobrazit dnešní poklesy",
    };
  }

  if (includesAny(text, ["historickem minimu", "historicke minimum", "nejnizsi cena"])) {
    return {
      text: "Produkt označujeme jako na historickém minimu jen při dostatečné historii a pokud je aktuální cena nejvýše přibližně 1 % nad doloženým minimem.",
      href: "/hledani",
      linkLabel: "Najít produkt",
    };
  }

  if (includesAny(text, ["nainstalovat", "aplikace", "pwa", "mobilu", "plocha"])) {
    return {
      text: "Šetřík podporuje instalaci jako PWA. Pokud ji prohlížeč nabízí, zobrazí se možnost Nainstalovat Šetřík a aplikace pak může běžet v samostatném okně.",
    };
  }

  if (includesAny(text, ["akce", "sleva", "slevy", "produkt", "obchod", "kde koupit", "cena"])) {
    return searchReply(raw);
  }

  return searchReply(raw);
}
