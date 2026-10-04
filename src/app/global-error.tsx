"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="cs">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f4f7f5", color: "#17251f" }}>
        <main role="alert" style={{ width: "min(100% - 32px, 640px)", margin: "64px auto", display: "grid", gap: 12 }}>
          <h1 style={{ margin: 0 }}>Tuto stránku se nepodařilo načíst</h1>
          <p style={{ margin: 0 }}>Došlo k chybě serveru. Zkuste to znovu, nebo se vraťte na hlavní stránku.</p>
          {error.digest ? <p style={{ margin: 0, color: "#52605a" }}>Kód {error.digest}</p> : null}
          <p style={{ margin: 0, display: "flex", gap: 12 }}>
            <button type="button" onClick={() => reset()}>Znovu načíst</button>
            {/* Root error replaces the app router, so this must be a full navigation. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Hlavní stránka</a>
          </p>
        </main>
      </body>
    </html>
  );
}
