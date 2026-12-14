export const programs = [
  { id: "albert", store: "Albert", name: "Můj Albert", mark: "A", color: "bg-sky-100 text-sky-900", url: "https://www.albert.cz/aplikace" },
  { id: "billa", store: "BILLA", name: "BILLA klub", mark: "B", color: "bg-amber-100 text-amber-950", url: "https://www.billa.cz/billa-klub/aplikace" },
  { id: "globus", store: "Globus", name: "Globus Bonus", mark: "G", color: "bg-orange-100 text-orange-950" },
  { id: "kaufland", store: "Kaufland", name: "Kaufland Card XTRA", mark: "K", color: "bg-red-100 text-red-950" },
  { id: "lidl", store: "Lidl", name: "Lidl Plus", mark: "L", color: "bg-blue-100 text-blue-950", url: "https://informace-pro-zakazniky.lidl.cz/SelfServiceCZ/s/article/Jak-prob%C3%ADh%C3%A1-registrace-Lidl-Plus" },
  { id: "penny", store: "PENNY", name: "Karta PENNY", mark: "P", color: "bg-yellow-100 text-yellow-950" },
  { id: "rossmann", store: "ROSSMANN", name: "ROSSMANN CLUB", mark: "R", color: "bg-rose-100 text-rose-950", url: "https://www.rossmann.cz/obsah/vernostni-programy/rossmann-club" },
  { id: "tesco", store: "Tesco", name: "Tesco Clubcard", mark: "T", color: "bg-indigo-100 text-indigo-950", url: "https://www.itesco.cz/account/register/cs-CZ/" },
  { id: "teta", store: "Teta", name: "Teta klub", mark: "T", color: "bg-fuchsia-100 text-fuchsia-950" },
  { id: "dm", store: "dm", name: "dm active beauty", mark: "dm", color: "bg-cyan-100 text-cyan-950" },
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
