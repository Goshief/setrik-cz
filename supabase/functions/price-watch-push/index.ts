import { createClient } from "npm:@supabase/supabase-js@2";

const hosts = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"]);
const encoder = new TextEncoder();

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function fromBase64url(text: string) {
  const value = text.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(value.padEnd(Math.ceil(value.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
}
const jsonPart = (value: unknown) => base64url(encoder.encode(JSON.stringify(value)));

async function generateVapid() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateKey = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const pub = new Uint8Array(65);
  pub[0] = 4;
  pub.set(fromBase64url(privateKey.x!), 1);
  pub.set(fromBase64url(privateKey.y!), 33);
  return { privateKey, publicKey: base64url(pub) };
}

async function sendPush(endpoint: string, key: CryptoKey, publicKey: string) {
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || !hosts.has(url.hostname) || url.username || url.password || url.port) return 410;
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const message = jsonPart({ alg: "ES256", typ: "JWT" }) + "." +
    jsonPart({ aud: url.origin, exp, sub: "https://setrik.cz/" });
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, encoder.encode(message));
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
    headers: { TTL: "3600", Authorization: "vapid t=" + message + "." + base64url(new Uint8Array(signature)) + ", k=" + publicKey },
  });
  await response.body?.cancel();
  return response.status;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const token = request.headers.get("x-setrik-push-token");
  if (!token || !/^[0-9a-f-]{72}$/.test(token)) return new Response(null, { status: 401 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const { data: config, error } = await db.rpc("price_watch_push_configuration", { sender_token: token });
    if (error || !config) return new Response(null, { status: 401 });
    let { private_key: privateKey, public_key: publicKey } = config;
    if (!privateKey) {
      const keys = await generateVapid();
      const result = await db.rpc("initialize_price_watch_push_keys", { jwk: keys.privateKey, public_key: keys.publicKey });
      if (result.error) throw result.error;
      ({ private_key: privateKey, public_key: publicKey } = result.data);
    }
    const key = await crypto.subtle.importKey("jwk", privateKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    const ready = await db.rpc("claim_price_watch_push");
    if (ready.error) throw ready.error;
    const deliveries = (ready.data ?? []) as { delivery_id: number; endpoint: string }[];
    await Promise.all(deliveries.map(async ({ delivery_id, endpoint }) => {
      const status = await sendPush(endpoint, key, publicKey).catch(() => 503);
      const { error } = await db.rpc("finish_price_watch_push", { delivery_id, response_status: status });
      if (error) throw error;
    }));
    return Response.json({ processed: deliveries.length });
  } catch {
    return new Response(null, { status: 503 });
  }
});
