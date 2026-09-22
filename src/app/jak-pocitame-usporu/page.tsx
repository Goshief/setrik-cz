import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Jak počítáme úsporu | Šetřík",
  description: "Metodika výpočtu doložené úspory z akčních a běžných cen letákových nabídek.",
};

export default function JakPocitameUsporuPage() {
  return (
    <main style={{ maxWidth: 850, margin: "0 auto", padding: "40px 20px 72px", lineHeight: 1.7 }}>
      <Link href="/muj-nakupni-seznam">← Zpět na nákupní seznam</Link>
      <h1>Jak počítáme úsporu</h1>
      <p>Šetřík počítá doloženou úsporu jen z konkrétní platné nabídky, u které má zároveň uvedenou akční cenu a vyšší běžnou cenu před slevou.</p>
      <h2>Vzorec pro jednu položku</h2>
      <p><strong>Úspora v Kč = (běžná cena − akční cena) × počet kusů.</strong></p>
      <p><strong>Úspora v % = (úspora v Kč ÷ součet běžných cen započítaných položek) × 100.</strong> Procento počítáme ze součtů, nikoliv průměrem procent jednotlivých výrobků.</p>
      <p>Například běžná cena 44,90 Kč, akční cena 34,90 Kč a 4 kusy znamenají úsporu 40 Kč. Procentní úspora je přibližně 22 %.</p>
      <h2>Co do výpočtu vstupuje</h2>
      <p>Každý řádek nákupního seznamu se započte podle svého množství. Běžná a akční cena musí patřit ke stejné doložené nabídce. Neaktivní, neplatné, blokované či nenalezené nabídky a produkty bez ověřené vyšší běžné ceny nepřidávají žádnou úsporu.</p>
      <h2>Cena s klubovou kartou</h2>
      <p>Klubovou cenu Šetřík ukazuje odděleně. Do součtu úspor ji nyní automaticky nezapočítává, protože nelze předpokládat, že zákazník kartu vlastní a splňuje podmínky akce. Ve výpočtu používá dostupnou nepodmíněnou akční cenu.</p>
      <h2>Proč může mít seznam jiné číslo než úvodní stránka?</h2>
      <p>Úvodní stránka pracuje jen s veřejným výběrem aktuálních nabídek. Její číslo se vztahuje výhradně k položkám z tohoto výběru, nikoliv automaticky k celému nákupnímu seznamu. Na stránce seznamu se započtou pouze položky, pro které jsou dostupné odpovídající cenové podklady. Pokud některé nabídky chybí, neslibujeme úsporu za celý nákup.</p>
      <p>Uváděné částky jsou orientační; platnost, dostupnost a podmínky ověřte u obchodníka.</p>
    </main>
  );
}
