/**
 * Fallback pro Suspense kolem `HomeFeedView` — kostra odpovídá nové landingové domovské stránce
 * (červená lišta + hero + vyhledávání), aby „načítání“ nevypadalo jako starý layout.
 */
export function HomeFeedFallback() {
  return (
    <div className="min-h-[60vh] bg-[#f5f5f5] px-3 py-6">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 bg-red-600 px-4 py-3">
          <div className="h-5 w-36 animate-pulse rounded bg-red-400/80" />
          <div className="h-5 w-28 animate-pulse rounded bg-red-400/80" />
        </div>
        <div className="space-y-4 bg-gradient-to-br from-slate-900 to-slate-800 px-4 py-6">
          <div className="h-9 w-4/5 max-w-lg animate-pulse rounded bg-slate-600/80" />
          <div className="h-5 w-3/5 max-w-md animate-pulse rounded bg-slate-600/60" />
          <div className="h-11 w-44 animate-pulse rounded-full bg-amber-300/70" />
        </div>
        <div className="p-4">
          <div className="mb-4 flex gap-2 rounded-full border border-slate-200 bg-white p-2 pl-4">
            <div className="h-10 flex-1 animate-pulse rounded-full bg-slate-100" />
            <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-slate-100" />
          </div>
          <div className="mb-2 h-4 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-24 w-full animate-pulse rounded-xl bg-slate-100" />
          <p className="mt-6 text-center text-sm text-slate-500">
            Načítáme nabídky…
          </p>
        </div>
      </div>
    </div>
  );
}
