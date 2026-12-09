# Agenti pro Šetřík

Tyto profily jsou vlastní agenti pro GitHub Copilot. Nejsou to běžící služby ani roboti na pozadí. Použijí se, až vybereš konkrétního agenta v nabídce Copilotu nebo mu zadáš úkol. Dostupnost závisí na tarifu Copilotu a nastavení účtu či organizace.

## Co pro Šetřík zvládnou

- **Produktový strážce:** převede zadání na kritéria a hlídá, aby se bez pokynu neměnily texty ani podpora placených kampaní.
- **Plánovač dokončení:** zmapuje hotové a chybějící části aplikace, závislosti a připraví seřazený plán dokončení.
- **Vývojář:** provede malou, cílenou změnu v aplikaci podle pravidel repozitáře.
- **Optimalizátor provozu a nákladů:** hledá zbytečná čtení, opakované požadavky, chybějící cache a nebezpečné opakování. Vyžaduje měření před změnou i po ní.
- **Supabase specialista:** kontroluje dotazy, schéma, RLS a kódy chyb.
- **Řešitel incidentů:** propojuje dostupné logy a verze nasazení napříč službami; odlišuje potvrzenou příčinu od odhadu.
- **Kontrola katalogu:** prověřuje importy letáků, ceny, platnost, duplicity a původ dat.
- **Bezpečnostní kontrolor:** hledá chyby v přístupech, autentizaci, tajemstvích a API.
- **GDPR a soukromí:** sestaví mapu osobních údajů, toků, účelů, retence a práv uživatelů; právní závěr předá k ověření odpovědné osobě.
- **QA tester:** připraví a provede cílené kontroly hlavních cest aplikace.
- **UX a přístupnost:** prověřuje mobilní ovládání, čitelnost, klávesnici a přístupnost.
- **Marketing a SEO:** hledá technické a obsahové příležitosti pro české publikum; existující texty nemění bez pokynu.
- **Sponzorované kampaně:** pomáhá dokončit označení, umístění, pravidla a měření placených kampaní.
- **Kontrolor změn:** hledá chyby a rizika v diffu před sloučením.
- **Koordinátor vydání:** připraví kroky nasazení a kontrolu po vydání; sám produkci nenasazuje.

## Doporučené pracovní postupy

- **Snížit Supabase volání:** optimalizátor provozu → Supabase specialista → vývojář → kontrolor změn → QA tester.
- **Dokončit část aplikace:** plánovač dokončení → produktový strážce → vývojář → kontrolor změn → QA tester.
- **Připravit sponzorované kampaně:** produktový strážce → specialista kampaní → marketing a SEO → kontrolor změn.
- **Prověřit soukromí:** GDPR a soukromí → bezpečnostní kontrolor → odpovědná osoba pro právní rozhodnutí.

## Přístup, oprávnění a náklady

Profily samy nedostávají hesla, tajné klíče ani přístup k Supabase, Cloudflare nebo Vercelu. Pokud má Copilot číst jejich živé protokoly nebo měnit jejich nastavení, je potřeba připojit odpovídající nástroj samostatně a dát mu jen potřebná oprávnění.

Samotné profily nic nespouštějí v aplikaci Šetřík a nezvyšují její provoz v Supabase. Jejich použití se řídí využitím GitHub Copilotu.

Role vycházejí z obecných specializací projektu Agency Agents; pokyny jsou přizpůsobené repozitáři Šetřík. Zdroj: https://github.com/msitarzewski/agency-agents
