export const programs = [
  { id: "albert", store: "Albert", name: "Můj Albert", url: "https://www.albert.cz/aplikace" },
  { id: "billa", store: "BILLA", name: "BILLA klub", url: "https://www.billa.cz/billa-klub/aplikace" },
  { id: "globus", store: "Globus", name: "Globus Bonus" },
  { id: "kaufland", store: "Kaufland", name: "Kaufland Card XTRA" },
  { id: "lidl", store: "Lidl", name: "Lidl Plus", url: "https://informace-pro-zakazniky.lidl.cz/SelfServiceCZ/s/article/Jak-prob%C3%ADh%C3%A1-registrace-Lidl-Plus" },
  { id: "penny", store: "PENNY", name: "Karta PENNY" },
  { id: "rossmann", store: "ROSSMANN", name: "ROSSMANN CLUB", url: "https://www.rossmann.cz/obsah/vernostni-programy/rossmann-club" },
  { id: "tesco", store: "Tesco", name: "Tesco Clubcard", url: "https://www.itesco.cz/account/register/cs-CZ/" },
  { id: "teta", store: "Teta", name: "Teta klub" },
  { id: "dm", store: "dm", name: "dm active beauty" },
];

export function partnerLink(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const link = new URL(value);
    if (link.protocol === "https:" && !link.username && !link.password) return link.href;
  } catch {
    return undefined;
  }
}

function normalizeStore(value: string) {
  return value.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("cs");
}

export function programForStore(store: string) {
  const name = normalizeStore(store);
  return programs.find((program) => normalizeStore(program.store) === name || normalizeStore(program.name) === name);
}

export function findCardPrograms(query: string) {
  const terms = normalizeStore(query).split(/\s+/).filter(Boolean);
  return programs.filter((program) => {
    const text = normalizeStore(`${program.store} ${program.name}`);
    return terms.every((term) => text.includes(term));
  });
}
