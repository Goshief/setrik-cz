import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { PrihlaseniClient } from "./PrihlaseniClient";

export const dynamic = "force-dynamic";

/**
 * useSearchParams vyžaduje Suspense hranici (Next.js App Router).
 * Stav konfigurace předáváme ze serveru — na klientovi NEXT_PUBLIC_* nemusí být k dispozici.
 */
export default function PrihlaseniPage() {
  const supabaseConfigured = isSupabaseConfigured();
  return (
    <Suspense
      fallback={
        <div style={{ padding: "2rem 1rem", maxWidth: 400, margin: "0 auto" }}>
          Načítání…
        </div>
      }
    >
      <PrihlaseniClient supabaseConfigured={supabaseConfigured} />
    </Suspense>
  );
}
