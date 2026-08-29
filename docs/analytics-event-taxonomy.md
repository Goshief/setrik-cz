# Analytics event taxonomy

Canonical source: `src/lib/analytics/taxonomy.ts`. Events are accepted only by
`POST /api/runtime-events`; the server canonicalizes legacy names, sanitizes
properties, derives authenticated identity from the session cookie, and writes
through the service-role client.

## Shared context

Every event has `event_name`, `occurred_at`, `anonymous_id`, `session_id`,
`pathname`, referrer/UTM fields, coarse device/browser/location hints, optional
entity/offer/store/category/search fields, sanitized `properties`, and
`schema_version`. Never send passwords, tokens, cookies, e-mail addresses,
phone numbers, raw IP addresses, or full user-agent strings.

Search attribution is deterministic: a click or add-to-list belongs to a query
only when that event carries `search_query`. Reports do not infer attribution
from proximity or session order.

## Canonical events

| Event | When | Important sanitized properties |
|---|---|---|
| `session_started` | New 30-minute analytics session | `landing` |
| `page_view` | Public route becomes active | `pathname` |
| `search_performed` | A non-empty search executes | `search_query`, `result_count`, store/category context |
| `search_zero_results` | Search returns exactly zero | `search_query`, `result_count: 0` |
| `search_result_clicked` | Search-result offer is opened | offer/store/category, `search_query`, placement |
| `filter_applied`, `filter_removed` | Filter changes | filter name/value |
| `sort_changed` | Sort changes | sort key |
| `store_selected`, `category_selected`, `location_changed` | Discovery context changes | selected value |
| `offer_impression` | Offer card reaches the visibility threshold | offer/store/category, placement, sponsored |
| `offer_viewed` | Offer detail is viewed | offer/store/category |
| `offer_clicked` | Offer CTA/card is clicked | offer/store/category, placement; query only when known |
| `add_to_list`, `remove_from_list` | Shopping-list item changes | offer/store/category, list key; query only when known |
| `shopping_list_created`, `shopping_list_cleared` | List lifecycle changes | item count |
| `shopping_plan_created`, `shopping_plan_updated` | Shopping plan changes | non-sensitive plan summary |
| `registration_started`, `registration_completed`, `login_completed` | Auth flow milestone | flow/source, never credentials |
| `pagination_clicked`, `navigation_clicked`, `external_link_clicked` | Navigation action | destination/position |
| `error_seen` | Bounded client error signal | pathname/error class only, never stack payloads with secrets |

Legacy and historical runtime names are documented in the canonical source and
map to one of these events. Unknown names are rejected.

## Reporting semantics

- A visitor is the pseudonymous browser `anonymous_id`; returning status is a
  browser-local marker and is not cross-device identity.
- A session expires after 30 minutes of inactivity.
- Funnel steps must occur in order in one session.
- Exit page is the last recorded pathname, not proof of browser close.
- Live analytics polls every 15 seconds and uses a five-minute activity window.
- Raw events have a documented target retention of approximately 90 days. The
  migration does not schedule deletion; operations must add a reviewed job.
