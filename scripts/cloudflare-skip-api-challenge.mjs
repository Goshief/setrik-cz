/**
 * Skip Cloudflare managed browser challenges for /api/* so health, location
 * and catalog JSON stay callable by CI and the app. Does not enable Under
 * Attack Mode.
 */
const ZONE_NAME = "setrik.cz";
const RULE_DESCRIPTION = "Skip browser challenge for server APIs";
const RULE_EXPRESSION = '(starts_with(http.request.uri.path, "/api/"))';

const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
if (!token) {
  console.log("CLOUDFLARE_API_TOKEN missing; skipping WAF API skip rule");
  process.exit(0);
}

const headers = {
  authorization: `Bearer ${token}`,
  "content-type": "application/json",
};

async function cf(path, init = {}) {
  const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers ?? {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) {
    const detail = JSON.stringify(body.errors ?? body, null, 2);
    throw new Error(`Cloudflare ${path} HTTP ${response.status}: ${detail}`);
  }
  return body;
}

const zones = await cf(`/zones?name=${encodeURIComponent(ZONE_NAME)}`);
const zoneId = zones.result?.[0]?.id;
if (!zoneId) {
  throw new Error(`Zone ${ZONE_NAME} was not found`);
}

const skipRule = {
  action: "skip",
  action_parameters: {
    ruleset: "current",
    phases: ["http_request_firewall_managed"],
    products: ["bic", "hot", "securityLevel", "waf"],
  },
  description: RULE_DESCRIPTION,
  enabled: true,
  expression: RULE_EXPRESSION,
};

let entrypoint;
try {
  entrypoint = await cf(
    `/zones/${zoneId}/rulesets/phases/http_request_firewall_custom/entrypoint`,
  );
} catch (error) {
  if (!String(error).includes("HTTP 404")) throw error;
  entrypoint = { result: { rules: [] } };
}

const existing = Array.isArray(entrypoint.result?.rules)
  ? entrypoint.result.rules
  : [];
const already = existing.some(
  (rule) =>
    rule.description === RULE_DESCRIPTION ||
    rule.expression === RULE_EXPRESSION,
);
if (already) {
  console.log("API skip rule already present");
  process.exit(0);
}

const rules = [
  skipRule,
  ...existing.map((rule) => {
    const copy = { ...rule };
    delete copy.id;
    delete copy.version;
    return copy;
  }),
];
await cf(`/zones/${zoneId}/rulesets/phases/http_request_firewall_custom/entrypoint`, {
  method: "PUT",
  body: JSON.stringify({
    description: entrypoint.result?.description ?? "setrik.cz custom rules",
    rules,
  }),
});
console.log("API skip rule deployed");
