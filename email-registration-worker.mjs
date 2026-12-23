import { EmailMessage } from "cloudflare:email";
import { Buffer } from "node:buffer";
import app from "./.open-next/worker.js";

import { prepareDefaultCatalog, readDefaultCatalog } from "./src/lib/akceSnapshot.ts";
export { AkcePages } from "./src/lib/akceSnapshot.ts";

import { checkPublicCatalogBudget } from "./src/lib/catalogBudgetCore.ts";
import { canEmbedCatalog, catalogScript, appendPreparedCatalog } from "./src/lib/akceDocument.ts";

const sender = "registrace@oznameni.setrik.cz";
const recipient = "klarka.konecna01@gmail.com";
const formatDate = new Intl.DateTimeFormat("cs-CZ", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Prague",
});

function buildEmail(job) {
  const subject = Buffer.from("Šetřík · Nová registrace").toString("base64");
  const body = Buffer.from(
    "Nový účet na Šetříku\n\nE-mail: " + job.email + "\nČas registrace: " +
    formatDate.format(new Date(job.registered_at)) + "\n",
  ).toString("base64").match(/.{1,76}/g).join("\r\n");
  const raw = [
    "From: " + sender,
    "To: " + recipient,
    "Subject: =?UTF-8?B?" + subject + "?=",
    "Date: " + new Date().toUTCString(),
    "Message-ID: <registration-" + job.user_id + "@oznameni.setrik.cz>",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    body,
    "",
  ].join("\r\n");
  return new EmailMessage(sender, recipient, raw);
}

async function sendRegistrationEmails(env) {
  const endpoint = new URL("/rest/v1/", env.NEXT_PUBLIC_SUPABASE_URL);
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing service role binding");
  const headers = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
  const claim = await fetch(new URL("rpc/claim_registration_emails", endpoint), {
    method: "POST", headers, body: "{}",
  });
  if (!claim.ok) throw new Error("Registration queue unavailable (HTTP " + claim.status + ")");
  const jobs = await claim.json();
  for (const job of jobs) {
    try {
      await env.REGISTRATION_EMAIL.send(buildEmail(job));
      const delivered = new URL("registration_email_outbox", endpoint);
      delivered.searchParams.set("user_id", "eq." + job.user_id);
      const recorded = await fetch(delivered, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ sent_at: new Date().toISOString(), email: null }),
      });
      if (!recorded.ok) throw new Error("Unable to record sent mail");
    } catch (error) {
      // The database lease makes the job eligible for retry.
      console.error("[registration-email]", error instanceof Error ? error.name : "send failed");
    }
  }
}

export default {
  async fetch(request, env, ctx) {
    // Serve only the crawl policy, never protected content, without a session.
    const robotsUrl = new URL(request.url);
    const indexingDisabled = robotsUrl.origin !== "https://setrik.cz" ||
      env.SETRIK_REQUIRE_VERIFIED_EMAIL === "true" ||
      env.SETRIK_ALLOW_INDEXING !== "true" ||
      ["1", "true", "yes"].includes(String(env.SETRIK_PRODUCTION_TRAFFIC_STOPPED ?? "").trim().toLowerCase());
    if (robotsUrl.pathname === "/robots.txt" &&
        (request.method === "GET" || request.method === "HEAD") &&
        indexingDisabled) {
      return new Response(request.method === "HEAD" ? null : "User-agent: *\nDisallow: /\n", {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    const start = Date.now();
    const upstream = await app.fetch(request, env, ctx);
    const pathname = robotsUrl.pathname.replace(/\/$/, "") || "/";
    const privateRoute = ["/admin", "/api", "/auth", "/prihlaseni", "/muj-ucet", "/muj-nakupni-seznam", "/zrnka", "/plan-nakupu"]
      .some(prefix => pathname === prefix || pathname.startsWith(prefix + "/"));
    const noIndex = indexingDisabled || privateRoute;
    const response = noIndex && upstream.status !== 101 ? new Response(upstream.body, upstream) : upstream;
    if (noIndex && upstream.status !== 101) response.headers.set("X-Robots-Tag", "noindex, nofollow");
    const pageMs = Date.now() - start;
    if (!canEmbedCatalog(request, response)) return response;
    try {
      // Send styles and script tags while the protected catalog read runs.
      const markup = (async () => {
        if (await checkPublicCatalogBudget(request, "discovery", env)) return null;
        const snapshot = await readDefaultCatalog(env);
        return snapshot ? catalogScript(await snapshot.text()) : null;
      })().catch(() => null);
      const page = new HTMLRewriter().on("head", {
        element(head) {
          head.onEndTag(appendPreparedCatalog(markup));
        },
      }).transform(response);
      page.headers.append("Server-Timing", "verifiedPage;dur=" + pageMs);
      page.headers.set("Cache-Control", "private, no-store");
      page.headers.delete("ETag");
      page.headers.delete("Content-Length");
      return page;
    } catch {
      return response;
    }
  },
  async scheduled(_event, env) {
    await Promise.all([
      sendRegistrationEmails(env),
      prepareDefaultCatalog(env).catch(() => console.warn("[akce] background refresh failed")),
    ]);
  },
};
export * from "./.open-next/worker.js";
