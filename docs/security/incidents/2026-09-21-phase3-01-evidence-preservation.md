# Incident P0 — Phase 3.1: preserve evidence of potential historical bulk access

**Incident:** [#101](https://github.com/Goshief/setrik-cz/issues/101)  
**Project:** Supabase `qeemacnpokbklmmyidet`; Cloudflare Worker `setrik-cz` / `setrik.cz`.  
**Status:** preservation/investigation OPEN. No historical bulk exfiltration established.  
**All times UTC.** Do not paste raw IPs, authorization headers, full log exports or service-role keys into issues, pull requests, CI output or public pages.

## 1. Immediate evidence preserved: aggregate PostgreSQL snapshot

Observed **2026-09-21 12:50–12:52 UTC** via read-only production SQL. `pg_stat_statements_info.stats_reset` = **2026-09-17 08:59:01.861823+00**; `dealloc = 0`. Extension `pg_stat_statements` installed; `pgaudit` not installed.

The query used a case-insensitive *query-text grouping heuristic*; because queries may mention several tables, this is **not a precise endpoint breakdown**. Counters are cumulative since reset, include application and troubleshooting requests, and are not scoped to the pre-containment period. `rows` is a PostgreSQL statement statistic **not HTTP response bytes, downloaded product count or evidence of a breach**.

| PostgreSQL role | Query group | Statement calls | Rows processed (pg_stat_statements) | Query shapes |
| --- | --- | ---: | ---: | ---: |
| anon | offers_visible | 17891 | 17891 | 23 |
| service_role | offers_visible | 1446 | 1446 | 4 |
| postgres | offers_raw | 128 | 4465 | 56 |
| anon | offer_price_snapshots | 112 | 112 | 4 |
| service_role | offers_raw | 64 | 64 | 1 |
| anon | get_active_leaflet_offers | 60 | 59 | 2 |
| postgres | offers_visible | 34 | 1772 | 25 |
| postgres | get_active_leaflet_offers | 10 | 2 | 10 |
| postgres | offer_price_snapshots | 4 | 101 | 4 |
| authenticated | offers_visible | 2 | 2 | 2 |

**Cannot be inferred:** individual requester, exact successful bulk read, number of returned offers, time of each query, response size, data destination, or motive. Do not label any role-level call count as scraper traffic.

## 2. Preservation priority — request logs (not yet obtained)

Start with **2026-09-17 00:00Z – 2026-09-21 09:00Z** and widen backward as retention permits. Bracket precise revocation time by migration history and deployment timestamps. Export *available* logs immediately before rolling retention removes them. Keep original UTC timestamps and unmodified JSON/CSV; retain exporter, extraction time, source, filter and SHA-256 checksum with each export.

### Supabase: direct public API gateway (primary evidence)

Direct requests to `qeemacnpokbklmmyidet.supabase.co` **do not traverse the setrik.cz Cloudflare zone**. Inspect Supabase dashboard → project → Logs → **API Gateway**, or Logs Explorer with query source Logs / `edge_logs`; export fixed time slices (maximum 24h per Management API call if used).

Prioritize:
- `/rest/v1/offers_visible`
- `/rest/v1/offer_price_snapshots`
- `/rest/v1/offers_raw`
- `/rest/v1/offers_active`
- `/rest/v1/rpc/get_active_leaflet_offers`

Preserve when logged: timestamp, method, path, query / `select`, `limit`, `offset`, `Range` request header, status, IP, user-agent, request ID, request/response size **if available**, and JWT role **not raw JWT**. Some fields are not logged on all tiers/sources; missing response-byte fields must not be reconstructed or invented.

Check availability/retention before interpreting no matching rows; a blank time slice does NOT prove no traffic. Supabase **Postgres database SQL diagnostics** (`execute_sql`) cannot query ClickHouse API gateway logs; this requires the dashboard/Logs Explorer, dedicated `query_logs` or Management API analytics permission.

### Cloudflare: public website and Worker API

Inspect Cloudflare Security Analytics (general HTTP traffic when available), WAF Security Events (only traffic flagged/actioned by security systems) and available HTTP request logs for host `setrik.cz`, plus Worker logs if retained. Prioritize:
- `/api/offers/export`
- `/api/shopping-list/offers`
- `/api/plan-nakupu/offers`
- `/api/home/offers`
- `/api/akce/offers`
- `/api/assistant/offers`
- `/api/search/suggestions`

Check `workers.dev` separately; requests there need not appear in website-zone analytics. Do not treat WAF Events (a subset of traffic) as a full access log. Existing challenge rule intentionally excludes `/api/`, so absence of challenge events for API traffic is expected and is not evidence of no access.

## 3. Analysis after preserving originals

Aggregate by **IP / ASN / time window / path / status / user agent**, and inspect repeated pagination (`Range`, `offset`, `limit`), many distinct filter values, sequential IDs, large response counts where actually logged, and unusual API calls outside normal UI flows. Compare before/after lockdown, allow for normal Šetřík server traffic, health checks, owner testing and legitimate search bots. Document each finding with an evidence file reference and limitations. Do not publish personal data, blacklist solely by IP, or attribute malicious intent without corroboration.

## 4. Chain-of-custody record (fill per actual export)

| Field | Value |
| --- | --- |
| Evidence identifier | PENDING |
| Platform and source | PENDING |
| Absolute time range in UTC | PENDING |
| Exporter and permissions | PENDING |
| Extraction time UTC | PENDING |
| File format, size, SHA-256 | PENDING |
| Storage location / restricted access | PENDING |
| Filters and known sampling/retention limits | PENDING |
| Review findings / linked incident note | PENDING |

Store raw logs in an **access-restricted evidence store with retention hold**, not in git history, tickets or a public storage bucket. Preserve originals read-only; analyze a copy.

## 5. Current blockers

The connected Supabase tool set has database `execute_sql` but **no API Gateway `query_logs`** action; Cloudflare Security Analytics / historical raw HTTP log access is not available through the connected tools here. Accordingly, **the aggregate DB snapshot is saved, but raw historical request logs are NOT yet preserved by this task.** Phase 3.1 must stay open until the actual exports and checksums are recorded.
