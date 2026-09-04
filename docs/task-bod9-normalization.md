# Bod 9 — normalizace pro matching

Normalizační vrstva je záměrně oddělená od původních source/canonical polí. Neopravuje historická data naslepo; vytváří auditovatelný profil pro bod 10.

## Invarianty

- textové klíče jsou lowercase, bez české diakritiky, s normalizovanými mezerami/interpunkcí,
- desetinná čárka se sjednocuje na tečku,
- hmotnost se převádí na kg, objem na l, kusy zůstávají ks,
- offer množství se bere jen z důvěryhodných `unit_base*`; raw OCR `pack_qty` bez unit base se nepovažuje za jisté,
- chybějící/nejisté atributy jsou v `issues`, nikoli doplněné odhadem,
- nové produkty i nabídky dostávají profil automaticky triggerem,
- profily jsou interní (RLS + pouze service role),
- silný rozpor mezi comparison-group taxonomií a canonical kategorií se označí pro review.

Produkční reality check při zavedení odhalil tři silné historické anomálie: Croissant máslový, Hroznové víno a Máslové sušenky. Ty nejsou automaticky přepsané; jsou označené jako problematické pro matching.
