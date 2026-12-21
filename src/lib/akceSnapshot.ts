import { loadDemoAkceOffersPage } from "./akceLeafletOnly";
import { buildAkceProductCards } from "./akceOffersPage";
import { DEFAULT_AKCE_FILTERS } from "./akceOffersQuery";
import { PUBLIC_AKCE_API_MAX_OFFERS, toPublicOffers } from "./publicOfferApi";
import { isProductionTrafficStopped } from "./productionTrafficStop";

type Binding = {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(url: string, init?: RequestInit): Promise<Response> };
};
type Env = { AKCE_PAGES?: Binding; SETRIK_PRODUCTION_TRAFFIC_STOPPED?: string };
type Snapshot = { saved: number; day: string; json: string };
const endpoint = "https://catalog.internal/default";
const prague = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" });
const current = (s: Snapshot) => s.day === prague.format(new Date()) &&
  s.saved <= Date.now() && Date.now() - s.saved < 10 * 60_000;

function catalog(env: Env) {
  const ns = env.AKCE_PAGES;
  return ns?.get(ns.idFromName("akce-v1"));
}

// Only the scheduled handler writes. No HTTP route exposes the object binding.
export async function prepareDefaultCatalog(env: Env) {
  if (isProductionTrafficStopped({ SETRIK_PRODUCTION_TRAFFIC_STOPPED: env.SETRIK_PRODUCTION_TRAFFIC_STOPPED })) return;
  const store = catalog(env);
  if (!store) return;
  const saved = Date.now();
  const day = prague.format(new Date(saved));
  const { partial, ...result } = await loadDemoAkceOffersPage(DEFAULT_AKCE_FILTERS, day);
  if (partial || !result.offers.length || result.statusDateYmd !== day) {
    console.warn("[akce] skipping incomplete snapshot");
    return;
  }
  const json = JSON.stringify({
    result: { ...result, offers: toPublicOffers(result.offers, PUBLIC_AKCE_API_MAX_OFFERS) },
    productCardsByOfferId: buildAkceProductCards(result),
    unavailable: false,
    preparedAt: new Date(saved).toISOString(),
  });
  const response = await store.fetch(endpoint, { method: "PUT", body: JSON.stringify({ saved, day, json }) });
  if (!response.ok) throw new Error("Catalog snapshot rejected");
}

export class AkcePages {
  private storage: {
    get(key: string): Promise<Snapshot | undefined>;
    put(key: string, value: Snapshot): Promise<void>;
  };
  constructor(ctx: { storage: AkcePages["storage"] }) { this.storage = ctx.storage; }

  async fetch(request: Request) {
    if (request.url !== endpoint) return new Response(null, { status: 404 });
    if (request.method === "PUT") {
      const next = await request.json() as Snapshot;
      if (!current(next) || !next.json || new TextEncoder().encode(next.json).length > 1_500_000)
        return new Response(null, { status: 400 });
      const previous = await this.storage.get("first");
      if (!previous || previous.saved < next.saved) await this.storage.put("first", next);
      return new Response(null, { status: 204 });
    }
    const data = await this.storage.get("first");
    if (!data || !current(data)) return new Response(null, { status: 404 });
    return new Response(data.json, { headers: {
      "Content-Type": "application/json", "Cache-Control": "private, no-store",
      "X-Akce-Prepared": new Date(data.saved).toISOString(),
    } });
  }
}

export async function readDefaultCatalog(env: Env) {
  const store = catalog(env);
  if (!store) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      store.fetch(endpoint),
      new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 800); }),
    ]);
    return response?.ok ? response : null;
  } finally { clearTimeout(timer); }
}
