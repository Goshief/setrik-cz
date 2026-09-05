# Letáky — production Definition of Done

Cíl: `obchod → nalezení letáku → stažení → Storage → leaflet_documents → cover → API → homepage → /letaky → /letaky/[id] → celý leták`.

## Uživatelský DoD

- [ ] Otevřu produkční Šetřík a v sekci **Akční letáky** vidím skutečnou aktuální obálku.
- [ ] Text homepage zůstává přesně:
  - `Akční letáky`
  - `Aktuální akce z obchodů, které má Šetřík právě v nabídce.`
  - `Všechny akce` → `/letaky`
- [ ] Karta vede na `/letaky/[id]`, nikdy na `/nabidky/...` ani `/obchody/...`.
- [ ] `/letaky` obsahuje pouze celé aktuální dokumenty a retailer filtry.
- [ ] `/letaky/[id]` otevře celý aktuální dokument přímo na Šetříku.
- [ ] PDF lze listovat, přibližovat, ovládat klávesnicí a swipem na mobilu.
- [ ] Přímý odkaz `?page=N` otevře požadovanou stranu.
- [ ] Fullscreen a sdílení fungují, pokud je podporuje prohlížeč.
- [ ] Schválené produktové hotspoty se zobrazí pouze tam, kde existují skutečná data o poloze.

## Bezpečnostní DoD

- [ ] Browser nikdy nedostává `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Public leaflet DTO neobsahuje `storage_bucket`, `storage_path` ani `internal_leaflet_key`.
- [ ] PDF a cover se zpřístupňují přes serverové route handlery a krátké signed URL pouze uvnitř serveru.
- [ ] Neplatné, budoucí, expired a failed dokumenty nejsou veřejně publikované.
- [ ] Admin diagnostika je chráněná existujícím admin guardem.

## Datový DoD

- [ ] Produkční migrace `20260905_expose_active_leaflet_documents_safely.sql` je aplikovaná.
- [ ] Produkční migrace `20260905_link_offers_to_leaflet_documents.sql` je aplikovaná.
- [ ] Produkční migrace `20260905_leaflet_regions.sql` je aplikovaná před regionálními zápisy.
- [ ] `leaflet-intake` obsahuje aktuální PDF a sibling `-cover.webp` pro publikované dokumenty.
- [ ] `leaflet_documents` obsahuje alespoň jeden dokument platný pro dnešní datum.
- [ ] `offers_raw.leaflet_id` drží lineage tam, kde nabídka vznikla z konkrétního letáku.

## Import a monitoring

- [ ] GitHub Actions workflow `leaflet-ingest.yml` je na default branchi a schedule je aktivní.
- [ ] Repository secrets `NEXT_PUBLIC_SUPABASE_URL` a `SUPABASE_SERVICE_ROLE_KEY` jsou nastavené.
- [ ] Runner má `poppler-utils` a generuje první stranu do WebP.
- [ ] Scheduled ingest proběhne alespoň jednou úspěšně v režimu `--apply`.
- [ ] `npm run check:leaflet-freshness` po importu projde.
- [ ] `/admin/letaky` ukazuje aktuální/stale/missing stav retailerů.
- [ ] `/api/health/leaflets` vrací 200, když existují aktuální publikovatelné dokumenty.

## Regrese a release gate

- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `LEAFLET_E2E_BASE_URL=<preview> npm run test:e2e:leaflets`
- [ ] Homepage regresní test potvrzuje přesné copy a `/letaky` routing.
- [ ] Catalog regresní test potvrzuje retailer filtry a zákaz offer/store fallbacků.
- [ ] Viewer regresní test potvrzuje file proxy, PDF.js, keyboard, fullscreen, share a deep-link.
- [ ] Mobilní ruční smoke test: iOS Safari + Android Chrome.
- [ ] Desktop ruční smoke test: Chrome + Safari/Firefox.

## Aktuální známé rollout blokery

Tento dokument je release gate, ne tvrzení o produkčním stavu. V době implementace na pracovní větvi:

1. pracovní větev není sloučená ani nasazená do produkce;
2. připojení k produkčnímu Supabase vracelo `Connection terminated due to connection timeout`, takže nové DDL migrace nebylo možné spolehlivě potvrdit jako aplikované;
3. poslední ověřený produkční audit měl `0` aktuálních publikovatelných řádků v `leaflet_documents`;
4. existence GitHub Actions secrets a první úspěšný scheduled `--apply` run nejsou z pracovní větve ověřitelné.

Produkční DoD je splněný až po uzavření všech nezaškrtnutých bodů výše.
