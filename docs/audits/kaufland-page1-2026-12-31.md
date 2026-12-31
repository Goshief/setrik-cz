# Kaufland – strana 1: vizuální audit před schvalováním

Leták: `2e14c8ea-82d7-4d88-b0a5-b40fdb046c96`, platnost 28. 12. 2026 – 5. 1. 2027.

Podklad: snímek veřejné čtečky dodaný uživatelem 31. 12. 2026 (horní a střední část první strany; dolní část není celá vidět). Nejde o kontrolu originálního PDF v plném rozlišení. **Tento soubor je pouze audit, nikoli schválení ani import.**

## Čitelné nabídky na snímku (orientační přepis)

| Výrobek na stránce | Zobrazená akční cena | Stav |
|---|---:|---|
| Rajčata mini Roma | 19,90 Kč | vyžaduje samostatného kandidáta a ověření balení |
| Hrozny bílé bezsemenné | 39,90 Kč | vyžaduje samostatného kandidáta a ověření balení |
| Bageta ze zmrazeného polotovaru | 9,90 Kč | již schválená nabídka 2211, na snímku otevřen detail |
| Bohemilk máslo | 29,90 Kč | ověřit podmínku ceny a balení |
| Bohemilk plátky sýra | 27,90 Kč | ověřit podmínku ceny a balení |
| Divovů Baby šunka | 19,90 Kč | ověřit přesný název a balení |
| Uzené vepřové ramínko | 89,90 Kč | ověřit jednotku a podmínku |
| Agricol Eidam 30 % | 13,90 Kč | ověřit balení |
| Česneková sýrová pomazánka | 9,90 Kč | ověřit balení |
| Lay's Chipsy | 27,90 Kč | ověřit balení a varianty |

**Pozor:** ceny jsou přepsané z viditelné části screenshotu, nikoli ověřené proti původnímu PDF. Nepoužívat pro automatické zveřejnění.

## Prokázané chyby extrakce

- Kandidát `dfadb29b-f489-4ecd-97fb-e27a240a08cd` slučuje rajčata a hrozny do jediného názvu s cenou 19,90 Kč; ve skutečnosti jde o dva samostatné produkty s odlišnými cenovkami.
- Kandidát `b2c0fb65-a6b2-4ec2-b4f9-b5227a182267` slučuje eidam a pomazánku; nelze použít jako jednu nabídku.
- Kandidát `5634ffb8-2198-48ee-8bce-db84441874fd` má název bagety, ale cenu 39,90 Kč, která na stránce náleží jiné nabídce; není vhodný ke schválení.
- Kandidát `00cf0e21-8dd8-4574-801d-a6785719e363` slučuje máslo a šunku, cena 27,90 Kč patří další nabídce.
- Část karanténních kandidátů má nulový nebo nesmyslný název a bounding box překrývající více výrobků.

## Bezpečný postup

1. Nezveřejňovat ani hromadně nepřevádět 18 karanténních kandidátů.
2. Získat originální PDF stránky 1 v plném rozlišení; zkontrolovat produkt, gramáž, cenu, podmínky akce a přesné bbox zvlášť.
3. Připravit samostatné kandidáty pro každý ověřený výrobek a projít moderací; zachovat původní karanténu pro audit.
4. Až poté ověřit veřejné API, kliknutí a správný detail pro každou schválenou položku na mobilu a desktopu.

Záměrně bez zápisu do Supabase, změny parseru nebo Lidl.
