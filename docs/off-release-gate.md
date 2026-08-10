# OFF release gate

Jedno místo pro rozhodnutí, zda je Open Food Facts candidate image flow připravený na produkční limited rollout.
Status níže odpovídá jen doloženému stavu (build/test/docs), ne předpokladům.

## Gate checklist

| # | Gate item | Stav | Důkaz / poznámka |
|---|---|---|---|
| 1 | Build status | PASS | `leaflet-review-app`: `npm run build` PASS, `setrik`: `npm run build` PASS |
| 2 | Relevant test status | PASS | OFF testy (`open-food-facts-service`, `image-candidate-pipeline`, `generation-request-candidate-decision`, `generation-requests-panel-view`) + Setrik render testy PASS |
| 3 | Migrace aplikované | BLOCKED | Migrace existují, ale není zde runtime potvrzení aplikace v cílovém staging/prod prostředí |
| 4 | Staging approve flow ověřen | BLOCKED | Test postup existuje, ale chybí doložený staging výsledek po posledním release kandidátu |
| 5 | Staging reject flow ověřen | BLOCKED | Test postup existuje, ale chybí doložený staging výsledek po posledním release kandidátu |
| 6 | Setrik render ověřen | PASS/BLOCKED | PASS na úrovni kódu a testů; BLOCKED pro finální gate bez staging runtime potvrzení |
| 7 | Rollback postup připraven | PASS | Pokryto v `docs/off-rollout-checklist.md` |
| 8 | Monitoring připraven | PASS | Pokryto v `docs/off-monitoring-sql.md` a `docs/off-first-day-monitoring.md` |
| 9 | Auto-approve vypnuto/potvrzeno | PASS | Auto-approve není v aktuální implementaci aktivní |
| 10 | Rollout scope potvrzen | BLOCKED | Chybí explicitní business/ops potvrzení rozsahu limited rolloutu |

## Rozhodovací blok

### READY FOR LIMITED ROLLOUT

Platí pouze pokud jsou všechny body checklistu ve stavu PASS (včetně staging runtime verifikace a scope sign-off).

### NOT READY

Aktuální stav: **NOT READY**.

### BLOCKED BY

- Nepotvrzené aplikování migrací v cílovém prostředí.
- Chybějící doložený staging smoke-test approve flow.
- Chybějící doložený staging smoke-test reject flow.
- Chybějící explicitní potvrzení rollout scope (kdo, co, kdy, na jaký rozsah).

