import Link from "next/link";

const features = [
  ["1. Historie ceny produktu", "/produkt", "Detail produktu → Historie ceny"],
  ["2. Minimum 30/90 dní", "/produkt", "Detail produktu → Historie ceny"],
  ["3. Hlídač ceny", "/produkt", "Detail produktu → Hlídač ceny"],
  ["4. Šetřík skóre", "/produkt", "Detail produktu → Šetřík skóre"],
  ["5. Porovnání mezi obchody", "/produkt", "Detail produktu → Ceny stejného produktu"],
  ["6. Nejlevnější obchod pro seznam", "/muj-nakupni-seznam", "Nákupní seznam → scénář 1 obchod"],
  ["7. Nejlevnější kombinace 2 obchodů", "/muj-nakupni-seznam", "Nákupní seznam → scénář 2 obchody"],
  ["8. Levnější alternativa produktu", "/produkt", "Detail produktu → Levnější alternativy"],
  ["9. Produkt na historickém minimu", "/produkt", "Detail produktu → štítek historického minima"],
  ["10. Dnes nejvíc zlevnily", "/", "Homepage → Dnes nejvíc zlevnily (jen když jsou doložené dnešní poklesy)"],
  ["11. Sdílení seznamu odkazem", "/muj-nakupni-seznam", "Nákupní seznam → Sdílet"],
  ["12. QR kód nákupního seznamu", "/muj-nakupni-seznam", "Nákupní seznam → QR kód (po přidání položky)"],
  ["13. PWA / instalace do mobilu", "/", "Tlačítko Nainstalovat Šetřík se zobrazí v podporovaném prohlížeči"],
  ["14. Browser notifikace", "/produkt", "Detail produktu → Hlídač ceny → Povolit oznámení"],
  ["15. Průvodce Šetříkem", "/", "Plovoucí tlačítko Poradit vpravo dole"],
] as const;

export const metadata = {
  title: "Stav funkcí Šetříku",
  description: "Kontrolní přehled nasazených funkcí Šetříku a kde je na webu najít.",
};

export default function StavPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <div className="mb-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">Kontrolka releasu</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-950">Stav funkcí Šetříku</h1>
        <p className="mt-2 text-slate-700">
          Pokud vidíte tuto stránku na setrik.cz, aktuální release obsahující tento přehled byl nasazen do produkce.
          Jednotlivé funkce mohou být podmíněné daty, podporou prohlížeče nebo obsahem nákupního seznamu.
        </p>
      </div>

      <div className="grid gap-3">
        {features.map(([name, href, where]) => (
          <article key={name} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span aria-label="součást releasu" className="inline-block h-3 w-3 rounded-full bg-emerald-600" />
                <h2 className="font-semibold text-slate-950">{name}</h2>
              </div>
              <p className="mt-1 text-sm text-slate-600">{where}</p>
            </div>
            <Link href={href} className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
              Otevřít
            </Link>
          </article>
        ))}
      </div>

      <p className="mt-8 text-sm text-slate-500">
        Zelená tečka znamená, že funkce je součástí nasazeného buildu. Neznamená dostupnost konkrétních cenových dat pro každý produkt.
      </p>
    </main>
  );
}
