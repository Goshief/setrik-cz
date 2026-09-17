export const STOPPED_SUPABASE_HOSTS = [
  "qeemacnpokbklmmyidet.supabase.co",
  "db.qeemacnpokbklmmyidet.supabase.co",
] as const;

const STOPPED_HOST_SET = new Set<string>(STOPPED_SUPABASE_HOSTS);

function trimEnv(v: string | undefined): string | undefined {
  if (v == null || v === "") return undefined;
  const t = v.trim();
  return t === "" ? undefined : t;
}

export function isProductionTrafficStopped(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const flag = trimEnv(env.SETRIK_PRODUCTION_TRAFFIC_STOPPED)?.toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes";
}

export function isStoppedSupabaseUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    return STOPPED_HOST_SET.has(new URL(url).host.toLowerCase());
  } catch {
    return url.toLowerCase().includes("qeemacnpokbklmmyidet");
  }
}

export const MAINTENANCE_HTML = `<!doctype html>
<html lang="cs">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Šetřík – údržba</title>
  </head>
  <body>
    <main>
      <h1>Probíhá údržba</h1>
      <p>Služba je dočasně nedostupná. Databázový provoz je zastavený.</p>
    </main>
  </body>
</html>`;
