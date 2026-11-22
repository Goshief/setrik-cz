"use client";

import { useEffect, useState } from "react";
import { filterAdminAccounts, summarizeAdminAccounts, type AdminAccount } from "@/lib/adminAccounts";

type Result = { accounts: AdminAccount[] } | { error: string };

const accountDate = new Intl.DateTimeFormat("cs-CZ", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Prague",
});

function formatAccountDate(value: string | null) {
  return value ? accountDate.format(new Date(value)) : "—";
}

export function AdminAccounts() {
  const [result, setResult] = useState<Result | null>(null);
  const [query, setQuery] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [shown, setShown] = useState(50);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadAccounts() {
      try {
        const response = await fetch("/api/admin/accounts", {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok || !Array.isArray(payload.accounts)) {
          setResult({ error: typeof payload.error === "string" ? payload.error : "Účty se nepodařilo načíst." });
          return;
        }
        setResult({ accounts: payload.accounts });
      } catch {
        if (!controller.signal.aborted) setResult({ error: "Účty se nepodařilo načíst." });
      }
    }

    void loadAccounts();
    return () => controller.abort();
  }, [attempt]);

  const accounts = result && "accounts" in result ? result.accounts : null;
  const filtered = accounts ? filterAdminAccounts(accounts, query, unconfirmed) : [];

  return (
    <section className="mb-6 rounded-lg border bg-card p-4">
      <h2 className="text-lg font-semibold">Registrované účty</h2>
      {!result ? <p role="status">Načítám účty…</p> : null}
      {result && "error" in result ? (
        <div>
          <p role="alert">{result.error}</p>
          <button className="underline" type="button" onClick={() => {
            setResult(null);
            setAttempt((value) => value + 1);
          }}>Načíst znovu</button>
        </div>
      ) : null}
      {accounts ? (
        <>
          <dl className="my-4 grid gap-3 sm:grid-cols-2">
            {[7, 30].map((days) => {
              const summary = summarizeAdminAccounts(accounts, days);
              return <div key={days}>
                <dt className="font-medium">Za posledních {days} dní</dt>
                <dd>{summary.registrations} registrací · {summary.confirmations} potvrzení e-mailu</dd>
              </div>;
            })}
          </dl>
          <div className="my-4 flex flex-wrap items-end gap-3">
            <label className="grid gap-1">Vyhledat podle e-mailu
              <input className="rounded border p-2" type="search" value={query}
                onChange={(event) => { setQuery(event.target.value); setShown(50); }} />
            </label>
            <label className="flex items-center gap-2 py-2">
              <input type="checkbox" checked={unconfirmed}
                onChange={(event) => { setUnconfirmed(event.target.checked); setShown(50); }} />
              Jen nepotvrzené e-maily
            </label>
          </div>
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr>
                  <th scope="col" className="p-2">E-mail</th>
                  <th scope="col" className="p-2">Registrace</th>
                  <th scope="col" className="p-2">Potvrzení e-mailu</th>
                  <th scope="col" className="p-2">Poslední přihlášení</th>
                </tr></thead>
                <tbody>{filtered.slice(0, shown).map((account) => (
                  <tr key={account.id} className="border-t">
                    <td className="p-2">{account.email ?? "Bez e-mailu"}</td>
                    <td className="p-2">{formatAccountDate(account.registeredAt)}</td>
                    <td className="p-2">{account.confirmedAt ? formatAccountDate(account.confirmedAt) : account.email ? "Nepotvrzený" : "—"}</td>
                    <td className="p-2">{formatAccountDate(account.lastSignInAt)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p>{accounts.length ? "Žádný účet neodpovídá filtru." : "Zatím nejsou registrované žádné účty."}</p>}
          {filtered.length > shown ? <button className="mt-3 underline" type="button"
            onClick={() => setShown((value) => value + 50)}>Zobrazit dalších 50</button> : null}
        </>
      ) : null}
    </section>
  );
}
