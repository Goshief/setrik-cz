/**
 * Viditelný stav během streamu RSC — aby „načítá“ nebylo synonymem prázdné obrazovky.
 */
export default function AppLoading() {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-slate-600"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div
        className="h-9 w-9 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700"
        aria-hidden
      />
      <p className="text-sm font-medium">Načítání…</p>
    </div>
  );
}
