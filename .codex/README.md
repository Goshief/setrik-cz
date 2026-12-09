# Codex agenti pro Šetřík

Profily v `.codex/agents/*.toml` jsou místní Codex subagenti převedení z původních GitHub Copilot profilů v `.github/agents/`.

## Použití

Otevři tento repozitář v Codexu a napiš například: „Použij `setrik_traffic_cost_optimizer` a pouze zkontroluj opakovaná volání Supabase.“ Codex je spustí jako pomocníka a vrátí výsledek do hlavní konverzace.

## Oprávnění

Subagent dědí pracovní složku, nástroje, sandbox a schvalování od hlavní relace. Jeho pokyny, aby například neupravoval soubory, nejsou samostatnou technickou blokací. U auditních rolí proto spusť hlavní relaci v režimu pouze pro čtení. Implementační roli pouštěj pouze s oprávněními, která chceš udělit.

Tyto profily se nespouštějí na pozadí a nevytvářejí tlačítka v administraci Šetříku. Slouží jako specializované role pro místní Codex. Konfigurace omezuje souběh na dva pomocníky, aby se zbytečně nespouštělo mnoho úloh najednou.
